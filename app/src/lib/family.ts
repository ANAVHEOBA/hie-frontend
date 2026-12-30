// Family access: someone I trust can take USDC from my wallet, up to a limit
// that the wallet itself keeps. Cache-first like balance.ts.

import { createSignal } from 'solid-js';
import { quoteOfframp } from './offramp';
import { TransferApiError, parse, post, type PreparedTransfer } from './transfers';
import { signChallenge } from './webauthn';

export type FamilyLink = {
  id: string;
  /** The other person. */
  tag: string | null;
  /** What I call them. Only for people I added, and only I see it. */
  name: string | null;
  state: 'adding' | 'active' | 'paused';
  limit_usdc: string;
  period_days: number;
  /** These three are null while the network can't be reached. */
  spent_usdc: string | null;
  available_usdc: string | null;
  more_at_unix: number | null;
  /** They have a passkey that isn't allowed yet, usually a new phone. */
  new_passkeys: boolean;
};

export type Family = { giving: FamilyLink[]; receiving: FamilyLink[] };

export type ChangeKind = 'add' | 'limit' | 'pause' | 'resume' | 'passkeys' | 'remove';

type Change = {
  id: string;
  access_id: string;
  kind: ChangeKind;
  state: 'unsent' | 'sending' | 'done';
};

type PreparedChange = { change: Change; publicKey: PreparedTransfer['publicKey'] };

/** Something the server has prepared, waiting for my passkey. */
export type Ready = {
  /**
   * `onApproved` runs once nothing is left for me to do. Throws when it did not
   * happen; gives back false when the network still hasn't said.
   */
  approve: (onApproved: () => void) => Promise<boolean>;
};

const toApprove = (change: PreparedChange): Ready => ({
  approve: (onApproved) => approveChange(change, onApproved),
});

/** The page of family screens. Not /family, which is the server's. */
export const FAMILY_PAGE = '/my-family';

const CACHE_KEY = 'hie-family';

/** The home screen shows this, so an odd answer must not get that far. */
const isFamily = (value: unknown): value is Family =>
  Array.isArray((value as Family | null)?.giving) &&
  Array.isArray((value as Family | null)?.receiving);

function cached(): Family | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    return isFamily(saved) ? saved : undefined;
  } catch {
    return undefined;
  }
}

const [family, setFamily] = createSignal<Family | undefined>(cached());
export { family };

let inflight: Promise<void> | undefined;

export function refreshFamily(): Promise<void> {
  inflight ??= (async () => {
    try {
      const response = await fetch('/family');
      if (!response.ok) return; // signed out or backend down — keep the cache
      const fresh: unknown = await response.json();
      if (!isFamily(fresh)) return;
      setFamily(fresh);
      localStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
    } catch {
      // Network hiccup — the cached value stands.
    } finally {
      inflight = undefined;
    }
  })();
  return inflight;
}

const WATCH_MS = 8000;

/** Keeps the amounts live while the page is on screen. Returns a stop function. */
export function watchFamily(): () => void {
  const look = () => {
    if (!document.hidden) void refreshFamily();
  };
  look();
  const timer = setInterval(look, WATCH_MS);
  document.addEventListener('visibilitychange', look);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', look);
  };
}

/* ---- words and numbers ---- */

export const PERIODS = [
  { days: 1, tab: 'Day', every: 'a day', last: 'the last 24 hours' },
  { days: 7, tab: 'Week', every: 'a week', last: 'the last 7 days' },
  { days: 30, tab: 'Month', every: 'a month', last: 'the last 30 days' },
];
export const period = (days: number) => PERIODS.find((item) => item.days === days) ?? PERIODS[1];

/** "$50", "$12.50". Rounded down: never promise a cent that isn't there. */
export function usd(value: number | string): string {
  const cents = Math.floor(Number(value) * 100 + 1e-6);
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export const tagOf = (link: FamilyLink) => (link.tag ? `@${link.tag}` : 'A Hie user');
export const nameOf = (link: FamilyLink) => link.name ?? tagOf(link);

/** What is left of the limit, whatever the wallet holds. Undefined if unknown. */
export const leftOf = (link: FamilyLink) =>
  link.spent_usdc === null
    ? undefined
    : Math.max(0, Number(link.limit_usdc) - Number(link.spent_usdc));

/** How much of the limit is left, from 0 to 1. */
export const shareLeft = (link: FamilyLink) => (leftOf(link) ?? 0) / Number(link.limit_usdc);

/** When some of the limit comes back: "at 3:40 PM", "on Friday". */
export function moreWhen(link: FamilyLink): string | undefined {
  if (!link.more_at_unix) return undefined;
  const at = new Date(link.more_at_unix * 1000);
  const days = (at.getTime() - Date.now()) / 86_400_000;
  if (days < 0) return 'soon';
  if (at.toDateString() === new Date().toDateString()) {
    return `at ${at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  }
  if (days < 6) return `on ${at.toLocaleDateString('en-US', { weekday: 'long' })}`;
  return `on ${at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}

const [rate, setRate] = createSignal<number | undefined>(undefined);
let rateAt = 0;

/** Naira for a dollar, for the "≈ ₦" hints. Asked for at most every 10 minutes. */
export function loadRate() {
  if (Date.now() - rateAt < 10 * 60_000) return;
  rateAt = Date.now();
  quoteOfframp(1).then(
    (quote) => setRate(quote.rate),
    () => {
      rateAt = 0;
    },
  );
}

export const inNaira = (usdc: number) =>
  rate() && usdc > 0
    ? `≈ ₦${(usdc * rate()!).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`
    : '';

/* ---- the owner's side ---- */

export const prepareAdd = async (input: {
  tag: string;
  name: string;
  limitUsdc: string;
  periodDays: number;
}): Promise<Ready> =>
  toApprove(await parse(
    await post('/family/prepare', {
      tag: input.tag,
      name: input.name,
      limit_usdc: input.limitUsdc,
      period_days: input.periodDays,
    }),
  ));

export const prepareChange = async (
  id: string,
  kind: Exclude<ChangeKind, 'add'>,
  limitUsdc?: string,
): Promise<Ready> =>
  toApprove(await parse(await post(`/family/${id}/changes`, { kind, limit_usdc: limitUsdc })));

export async function renameMember(id: string, name: string): Promise<void> {
  const response = await post(`/family/${id}/name`, { name });
  if (!response.ok) await parse(response);
  await refreshFamily();
}

/**
 * Has the owner approve a change, then waits for the wallet to have it.
 * `onApproved` runs once nothing is left for them to do. Throws when it did
 * not happen; gives back false when the network still hasn't said.
 */
async function approveChange(
  { change, publicKey }: PreparedChange,
  onApproved: () => void,
): Promise<boolean> {
  const credential = await signChallenge(publicKey);
  onApproved();
  const path = `/family/changes/${change.id}`;
  let seen: Change | undefined;
  try {
    // `keepalive`: closing the page right after approving must not stop it.
    seen = await parse<Change>(
      await post(`${path}/approve`, { credential }, { keepalive: true }),
    );
  } catch (error) {
    // `registration_failed` is the server's own storage error: not a "no".
    if (error instanceof TransferApiError && error.code !== 'registration_failed') throw error;
  }
  let seenSending = seen?.state === 'sending';
  for (let tries = 0; seen?.state !== 'done' && tries < 60; tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    seen = await fetch(path).then((response) => parse<Change>(response)).catch(() => undefined);
    if (seen?.state === 'sending') seenSending = true;
    if (seen?.state === 'unsent' && seenSending) {
      throw new Error('The network did not take this change. Try again.');
    }
  }
  await refreshFamily();
  return seen?.state === 'done';
}

/* ---- the member's side ---- */

/** Gets a payment from their wallet to mine ready to approve. Moves no money. */
export const prepareTake = async (
  id: string,
  amountUsdc: string,
  note: string,
): Promise<PreparedTransfer> =>
  parse(await post(`/family/${id}/take`, { amount_usdc: amountUsdc, note }));
