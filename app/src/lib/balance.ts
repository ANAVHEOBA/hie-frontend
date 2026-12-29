// Live smart-wallet USDC balance, from GET /wallet/balance (reads the SAC
// ledger entry on-chain). Cache-first like kyc.ts: last known value renders
// instantly, the network refresh lands behind it.

import { createSignal } from 'solid-js';

export type WalletBalance = {
  /** Decimal string, e.g. "0.5966331". */
  usdc: string;
  contract: string | null;
};

const CACHE_KEY = 'hie-balance';

function cached(): WalletBalance | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as WalletBalance) : undefined;
  } catch {
    return undefined;
  }
}

const [balance, setBalance] = createSignal<WalletBalance | undefined>(cached());
export { balance };

/** The balance as a number of USDC (≈ dollars). 0 until known. */
export const usdcAmount = () => Number(balance()?.usdc ?? 0) || 0;

let inflight: Promise<void> | undefined;

/** Fetches once; concurrent callers share the same request. */
export function refreshBalance(): Promise<void> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const response = await fetch('/wallet/balance');
      if (!response.ok) return; // signed out or backend down — keep the cache
      const fresh = (await response.json()) as WalletBalance;
      setBalance(fresh);
      localStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
    } catch {
      // Network hiccup — the cached value stands.
    } finally {
      inflight = undefined;
    }
  })();
  return inflight;
}
