// Earn: my USDC, lent out through Blend from my own wallet. Cache-first like
// balance.ts. Between answers the balance grows here at the rate it was given.

import { createSignal } from 'solid-js';
import { refreshActivity } from './activity';
import { refreshBalance } from './balance';
import type { Ready } from './family';
import { TransferApiError, parse, post, type PreparedTransfer } from './transfers';
import { signChallenge } from './webauthn';

export type Earn = {
  state: 'open' | 'paused';
  /** Interest over a year, like "0.0463". */
  rate: string;
  value_usdc: string;
  /** Null while a move is on its way. */
  earned_usdc: string | null;
  available_usdc: string;
  wallet_usdc: string;
  as_of_unix: number;
};

export type EarnMove = {
  id: string;
  kind: 'deposit' | 'withdraw';
  state: 'unsent' | 'sending' | 'done';
  amount_usdc: string;
  everything: boolean;
  tx_hash: string | null;
  created_at_unix: number;
};

/** The Earn page. Not /earn, which is the server's. */
export const EARN_PAGE = '/savings';
export const MIN_DEPOSIT = 1;

const CACHE_KEY = 'hie-earn';
const YEAR_SECONDS = 365 * 24 * 60 * 60;
/** Past this the numbers are too old to keep counting up from. */
const COUNT_FOR_SECONDS = 24 * 60 * 60;

/** The home screen shows this, so an odd answer must not get that far. */
const isEarn = (value: unknown): value is Earn =>
  typeof (value as Earn | null)?.value_usdc === 'string' &&
  typeof (value as Earn | null)?.rate === 'string';

function cached(): Earn | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    return isEarn(saved) ? saved : undefined;
  } catch {
    return undefined;
  }
}

const [earn, setEarn] = createSignal<Earn | undefined>(cached());
/** Why there is nothing to show: no wallet yet, or no answer. */
const [earnProblem, setEarnProblem] = createSignal<'no-wallet' | 'offline' | undefined>(undefined);
const [now, setNow] = createSignal(Date.now());
export { earn, earnProblem };

let inflight: Promise<void> | undefined;

export function refreshEarn(): Promise<void> {
  inflight ??= (async () => {
    try {
      const fresh: unknown = await parse(await fetch('/earn'));
      if (!isEarn(fresh)) throw new Error('unexpected answer');
      setEarn(fresh);
      setNow(Date.now());
      setEarnProblem(undefined);
      localStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
    } catch (error) {
      const noWallet = error instanceof TransferApiError && error.code === 'wallet_not_linked';
      setEarnProblem(noWallet ? 'no-wallet' : 'offline');
    } finally {
      inflight = undefined;
    }
  })();
  return inflight;
}

/** Keeps the page live while it is on screen. Returns a stop function. */
export function watchEarn(): () => void {
  const look = () => {
    if (!document.hidden) void refreshEarn();
  };
  look();
  const asking = setInterval(look, 10_000);
  const counting = setInterval(() => {
    if (!document.hidden) setNow(Date.now());
  }, 1000);
  document.addEventListener('visibilitychange', look);
  return () => {
    clearInterval(asking);
    clearInterval(counting);
    document.removeEventListener('visibilitychange', look);
  };
}

/* ---- numbers ---- */

export const rateNow = () => Number(earn()?.rate ?? 0) || 0;
/** "4.6%" */
export const percent = () => `${(rateNow() * 100).toFixed(1)}%`;
const saved = () => Number(earn()?.value_usdc ?? 0) || 0;
export const hasSavings = () => saved() >= 0.01;

/** Interest since the server last looked. */
function sinceThen(): number {
  const seconds = now() / 1000 - (earn()?.as_of_unix ?? 0);
  return saved() * rateNow() * (Math.min(Math.max(seconds, 0), COUNT_FOR_SECONDS) / YEAR_SECONDS);
}

/**
 * What is in Earn this second. The pool rounds a deposit down by a hair, so a
 * millionth of a dollar is put back or $40 would read as $39.99.
 */
export const savedNow = () => saved() + sinceThen() + 0.000001;

/** Everything made so far, or undefined while a move is on its way. */
export function earnedNow(): number | undefined {
  const earned = earn()?.earned_usdc;
  return earned === null || earned === undefined ? undefined : Number(earned) + sinceThen();
}

/** Whole cents, never more than is there. */
export const cents = (amount: number) => Math.floor(amount * 100 + 1e-6) / 100;

/** "+$1.24", or "+$0.00031" while it is still small. */
export function gain(amount: number): string {
  const size = Math.abs(amount);
  const digits = size < 0.00001 || size >= 1 ? 2 : 5;
  return `${amount < 0 ? '−' : '+'}$${size.toFixed(digits)}`;
}

/* ---- moving money ---- */

/** Gets a move ready to approve. Moves no money. */
export async function prepareMove(input: {
  kind: EarnMove['kind'];
  amountUsdc?: string;
  everything?: boolean;
}): Promise<Ready> {
  const { move, publicKey } = await parse<{
    move: EarnMove;
    publicKey: PreparedTransfer['publicKey'];
  }>(
    await post('/earn/moves', {
      request_id: crypto.randomUUID(),
      kind: input.kind,
      amount_usdc: input.amountUsdc,
      everything: input.everything,
    }),
  );
  const path = `/earn/moves/${move.id}`;
  return {
    approve: async (onApproved) => {
      const credential = await signChallenge(publicKey);
      onApproved();
      let seen: EarnMove | undefined;
      try {
        // `keepalive`: closing the page right after approving must not stop it.
        seen = await parse<EarnMove>(
          await post(`${path}/approve`, { credential }, { keepalive: true }),
        );
      } catch (error) {
        // `registration_failed` is the server's own storage error: not a "no".
        if (error instanceof TransferApiError && error.code !== 'registration_failed') throw error;
      }
      let started = seen?.state === 'sending';
      for (let tries = 0; seen?.state !== 'done' && tries < 60; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        seen = await fetch(path)
          .then((response) => parse<EarnMove>(response))
          .catch(() => undefined);
        if (seen?.state === 'sending') started = true;
        if (seen?.state === 'unsent' && started) {
          throw new Error('The network did not take this. Try again.');
        }
      }
      void refreshEarn();
      void refreshBalance();
      void refreshActivity();
      return seen?.state === 'done';
    },
  };
}
