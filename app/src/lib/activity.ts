// Unified transaction feed — Spenda's grammar: one row model for every money
// event, whatever rail it rode. Merges five backend lists client-side:
//   GET /onramp/orders    — naira -> USDC bank deposits
//   GET /offramp/orders   — USDC -> naira withdrawals
//   GET /wallet/deposits  — CCTP crypto deposits (22 chains)
//   GET /transfers        — Hie tag payments, both directions
//   GET /earn/moves       — money put into Earn and taken out
// Cache-first like balance.ts; refreshActivity() after any money event
// (Spenda's refreshPostTransactionHomeData move).

import { createSignal } from 'solid-js';
import { badgeOf, tagBadge } from './receipt';
import type { EarnMove } from './earn';
import { transferName, type TagTransfer } from './transfers';

export type TxState = 'pending' | 'done' | 'failed';

export type Tx = {
  id: string;
  kind: 'bank-deposit' | 'crypto-deposit' | 'withdrawal' | 'tag' | 'earn';
  /** Row title, e.g. "Bank deposit", "Deposit · Base", "Withdrawal · GTBank". */
  title: string;
  /** OPay's trick: the status line lives under the title. */
  sub: string;
  state: TxState;
  sign: '+' | '-';
  /** Display amount in USDC. */
  usdc: number;
  timeUnix: number;
  /** Details-sheet rows (Spenda's TransactionDetails meta). */
  meta: { label: string; value: string }[];
  /** Withdrawals and tag payments open their live receipt instead of the details sheet. */
  receiptId?: string;
  /** The Hie tag on the other side, for their face on the row. */
  who?: string;
  /** Money moved under Family access. */
  family?: boolean;
};

const CACHE_KEY = 'hie-activity';

function cached(): Tx[] | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Tx[]) : undefined;
  } catch {
    return undefined;
  }
}

const [activity, setActivity] = createSignal<Tx[] | undefined>(cached());
export { activity };

/* ---- the bell ---- */

const SEEN_KEY = 'hie-activity-seen';

const [seenAt, setSeenAt] = createSignal(
  typeof window === 'undefined' ? 0 : Number(localStorage.getItem(SEEN_KEY)) || 0,
);

/** Money that came in since Activity was last open. None before the first visit. */
export const newMoney = () =>
  seenAt()
    ? (activity() ?? []).filter(
        (tx) => tx.sign === '+' && tx.state === 'done' && tx.kind !== 'earn' && tx.timeUnix > seenAt(),
      ).length
    : 0;

export function markActivitySeen() {
  const now = Math.floor(Date.now() / 1000);
  setSeenAt(now);
  try {
    localStorage.setItem(SEEN_KEY, String(now));
  } catch {
    /* private browsing */
  }
}

const num = (v: unknown) => Number(v ?? 0) || 0;
const title = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const short = (hash: string) => `${hash.slice(0, 6)}…${hash.slice(-4)}`;

function onrampSub(state: string): { sub: string; tx: TxState } {
  switch (state) {
    case 'initiated':
      return { sub: 'Waiting for transfer', tx: 'pending' };
    case 'completed':
      return { sub: 'Successful', tx: 'done' };
    case 'failed':
      return { sub: 'Failed', tx: 'failed' };
    case 'expired':
      return { sub: 'Expired', tx: 'failed' };
    default:
      return { sub: 'Processing', tx: 'pending' };
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function fromOnramp(order: any): Tx {
  const { sub, tx } = onrampSub(String(order.state ?? ''));
  const meta: Tx['meta'] = [];
  if (order.amount_ngn) meta.push({ label: 'Paid', value: `₦${Number(order.amount_ngn).toLocaleString()}` });
  if (order.rate) meta.push({ label: 'Rate', value: `₦${Math.round(Number(order.rate)).toLocaleString()}/$1` });
  if (order.fee) meta.push({ label: 'Fee', value: `${Number(order.fee)} USDC` });
  if (order.bank_name) meta.push({ label: 'Via', value: String(order.bank_name) });
  if (order.tx_hash) meta.push({ label: 'On-chain', value: short(String(order.tx_hash)) });
  meta.push({ label: 'Reference', value: String(order.id).slice(0, 8) });
  return {
    id: `on-${order.id}`,
    kind: 'bank-deposit',
    title: 'Bank deposit',
    sub,
    state: tx,
    sign: '+',
    usdc: num(order.amount_stablecoin),
    timeUnix: num(order.created_at_unix),
    meta,
  };
}

/** Reviews the user backed out of are not activity: nothing was sent. */
const wasSent = (order: any) =>
  order.deposit_state !== 'unsent' || ['completed', 'failed', 'refunded'].includes(order.state);

function fromOfframp(order: any): Tx {
  const { text: sub, tone } = badgeOf(order);
  const state: TxState = tone === 'done' ? 'done' : tone === 'pending' ? 'pending' : 'failed';
  const meta: Tx['meta'] = [];
  if (order.amount_ngn) meta.push({ label: 'You receive', value: `₦${Number(order.amount_ngn).toLocaleString()}` });
  if (order.rate) meta.push({ label: 'Rate', value: `₦${Math.round(Number(order.rate)).toLocaleString()}/$1` });
  if (order.account_name) meta.push({ label: 'To', value: String(order.account_name) });
  if (order.bank_account) meta.push({ label: 'Account', value: String(order.bank_account) });
  if (order.tx_hash) meta.push({ label: 'On-chain', value: short(String(order.tx_hash)) });
  meta.push({ label: 'Reference', value: String(order.id).slice(0, 8) });
  return {
    id: `off-${order.id}`,
    kind: 'withdrawal',
    receiptId: String(order.id),
    title: order.bank_name ? `Withdrawal · ${order.bank_name}` : 'Withdrawal',
    sub,
    state,
    sign: '-',
    usdc: num(order.amount_stablecoin),
    timeUnix: num(order.created_at_unix),
    meta,
  };
}

function fromCctp(deposit: any): Tx {
  const status = String(deposit.status ?? '');
  const state: TxState = status === 'credited' ? 'done' : status === 'failed' ? 'failed' : 'pending';
  const meta: Tx['meta'] = [{ label: 'Chain', value: title(String(deposit.chain ?? '')) }];
  if (deposit.burn_tx) meta.push({ label: 'Burn', value: short(String(deposit.burn_tx)) });
  if (deposit.mint_tx) meta.push({ label: 'Mint', value: short(String(deposit.mint_tx)) });
  return {
    id: `dep-${deposit.id}`,
    kind: 'crypto-deposit',
    title: `Deposit · ${title(String(deposit.chain ?? ''))}`,
    sub: state === 'done' ? 'Successful' : state === 'failed' ? 'Failed' : 'Confirming',
    state,
    sign: '+',
    usdc: num(deposit.amount_units) / 1e6, // EVM USDC is 6-decimal
    timeUnix: num(deposit.created_at_epoch),
    meta,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function fromTransfer(transfer: TagTransfer): Tx {
  const sent = transfer.direction === 'sent';
  const badge = tagBadge(transfer);
  return {
    id: `tag-${transfer.id}`,
    kind: 'tag',
    receiptId: `t-${transfer.id}`,
    who: transfer.tag ?? undefined,
    family: Boolean(transfer.family),
    title: `${transfer.split ? 'Split · ' : transfer.family ? 'Family · ' : sent ? 'To ' : 'From '}${transferName(transfer)}`,
    sub: badge.text,
    state:
      transfer.state === 'returned' ? 'failed' : badge.tone === 'done' ? 'done' : 'pending',
    sign: sent ? '-' : '+',
    usdc: num(transfer.amount_usdc),
    timeUnix: transfer.created_at_unix,
    meta: [],
  };
}

function fromEarn(move: EarnMove): Tx {
  const added = move.kind === 'deposit';
  return {
    id: `earn-${move.id}`,
    kind: 'earn',
    title: added ? 'Added to Earn' : 'Taken out of Earn',
    sub: move.state === 'done' ? 'Successful' : 'Processing',
    state: move.state === 'done' ? 'done' : 'pending',
    sign: added ? '-' : '+',
    usdc: num(move.amount_usdc),
    timeUnix: move.created_at_unix,
    meta: move.tx_hash ? [{ label: 'On-chain', value: short(move.tx_hash) }] : [],
  };
}

async function list(path: string): Promise<unknown> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

let inflight: Promise<void> | undefined;

export function refreshActivity(): Promise<void> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const [onramp, offramp, cctp, tags, earn] = await Promise.allSettled([
        list('/onramp/orders'),
        list('/offramp/orders'),
        list('/wallet/deposits'),
        list('/transfers'),
        list('/earn/moves'),
      ]);
      // Signed out (all rejected): keep whatever is cached.
      if ([onramp, offramp, cctp, tags, earn].every((result) => result.status !== 'fulfilled')) return;
      const txs: Tx[] = [
        ...(onramp.status === 'fulfilled' ? (onramp.value as any[]).map(fromOnramp) : []),
        ...(offramp.status === 'fulfilled' ? (offramp.value as any[]).filter(wasSent).map(fromOfframp) : []),
        ...(cctp.status === 'fulfilled' ? ((cctp.value as any).deposits as any[]).map(fromCctp) : []),
        ...(tags.status === 'fulfilled' ? (tags.value as TagTransfer[]).map(fromTransfer) : []),
        ...(earn.status === 'fulfilled' ? (earn.value as EarnMove[]).map(fromEarn) : []),
      ].sort((a, b) => b.timeUnix - a.timeUnix);
      setActivity(txs);
      localStorage.setItem(CACHE_KEY, JSON.stringify(txs));
    } catch {
      // Network hiccup — cache stands.
    } finally {
      inflight = undefined;
    }
  })();
  return inflight;
}
