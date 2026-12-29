// NGN -> USDC deposit (bank transfer) client, over HieBackend's Linq onramp.
// Mirrors Spenda's deposit lifecycle: create an order (one-time collection
// account at a locked rate), the user pays, the backend's webhook/reconciler
// advances the status, the client only reads it.

export type OnrampState =
  | 'initiated'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'expired'
  | 'unknown';

export type OnrampOrder = {
  id: string;
  idempotency_key: string;
  state: OnrampState;
  /** Raw Linq status line, e.g. "processing: sending crypto". */
  status: string;
  chain: string;
  coin: string;
  amount_stablecoin: string | null;
  amount_ngn: string | null;
  fee: string | null;
  rate: string | null;
  currency: string;
  account_number: string | null;
  bank_name: string | null;
  account_name: string | null;
  tx_hash: string | null;
  created_at_unix: number;
  expires_at_unix: number | null;
  completed_at_unix: number | null;
};

export type OnrampQuote = {
  rate: number;
  amount_ngn: number;
  amount_stablecoin: number;
};

const ERRORS: Record<string, string> = {
  amount_must_be_positive: 'Enter an amount above zero.',
  amount_too_small: 'Amount is too small — enter more.',
  amount_exceeds_cap: 'The maximum is $1,000 per deposit.',
  invalid_wallet_address: 'Deposits are not available right now.',
  unsupported_coin: 'Deposits are not available right now.',
  kyc_upgrade_required: 'kyc', // sentinel — caller opens the KYC sheet
  sign_in_required: 'Sign in to deposit.',
  linq_unavailable: 'Deposits are not available right now.',
  linq_provider_unavailable: 'The deposit service is busy — try again in a moment.',
  linq_rate_limited: 'Too many attempts — wait a minute and try again.',
};

function message(data: { error?: string; message?: string } | undefined): string {
  if (data?.error === 'linq_rejected' && data.message) return data.message;
  if (data?.error === 'onramp_invalid_input' && data.message && ERRORS[data.message]) {
    return ERRORS[data.message];
  }
  return (data?.error && ERRORS[data.error]) || 'Something went wrong. Try again.';
}

async function parse<T>(response: Response): Promise<T> {
  if (response.ok) return (await response.json()) as T;
  const data = await response.json().catch(() => undefined);
  throw new Error(message(data));
}

/** Buy-side NGN/USDC quote. Throws with a human message. */
export async function quoteOnramp(amountNgn: number): Promise<OnrampQuote> {
  return parse(await fetch(`/onramp/quote?amount_ngn=${encodeURIComponent(amountNgn)}`));
}

/**
 * Creates the order: Linq issues the one-time collection account. We send the
 * naira amount the user typed (`amount_ngn`); the backend back-solves the USDC
 * so Linq's bill lands on that figure (the fee comes out of the USDC delivered,
 * not added on top). So the user pays ≈ exactly what they typed. NOTE: Linq's
 * onramp API itself has no naira mode — the back-solve lives in HieBackend; do
 * not send `amount_ngn` straight to Linq.
 */
export async function createOnramp(
  amountNgn: number,
  idempotencyKey: string,
): Promise<OnrampOrder> {
  return parse(
    await fetch('/onramp/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        amount_ngn: amountNgn,
        coin: 'stellar',
        idempotency_key: idempotencyKey,
      }),
    }),
  );
}

export async function getOnramp(id: string): Promise<OnrampOrder> {
  return parse(await fetch(`/onramp/orders/${id}`));
}

/** "I have Paid": asks the backend to check Linq right now. */
export async function refreshOnramp(id: string): Promise<OnrampOrder> {
  return parse(await fetch(`/onramp/orders/${id}/refresh`, { method: 'POST' }));
}

const ORDER_KEY = 'hie-onramp-order';

export function rememberOrder(id: string) {
  localStorage.setItem(ORDER_KEY, id);
}

export function forgetOrder() {
  localStorage.removeItem(ORDER_KEY);
}

export function storedOrder(): string | null {
  return typeof window === 'undefined' ? null : localStorage.getItem(ORDER_KEY);
}
