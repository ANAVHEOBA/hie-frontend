// USDC -> NGN cash-out client, over HieBackend's Linq offramp. The flow is
// Spenda's withdrawal machine: verify the destination to a bank-confirmed
// name first (never trust a typed name), then authorize-and-create — a
// passkey challenge bound to the exact order (their pinAttestation, our
// Face ID). The on-chain wallet send settles the order afterwards.

import { signChallenge } from './webauthn';

export type Bank = { name: string; bank_code: string };

export type Beneficiary = {
  id: string;
  bank_code: string;
  account_number: string;
  account_name: string;
  bank_name: string;
  label: string | null;
  created_at_unix: number;
  last_used_at_unix: number | null;
};

export type OfframpQuote = {
  rate: number;
  amount_ngn: number;
  amount_stablecoin: number;
};

export type OfframpState =
  | 'initiated'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'refunded'
  | 'expired'
  | 'unknown';

export type OfframpOrder = {
  id: string;
  state: OfframpState;
  status: string;
  amount_ngn: string | null;
  amount_stablecoin: string | null;
  rate: string | null;
  /** Linq's Stellar deposit address the wallet pays. */
  wallet_address: string;
  bank_account: string;
  bank_name: string;
  account_name: string;
  tx_hash: string | null;
  deposit_tx_hash: string | null;
  /** Where the user's own USDC is, whatever the bank side says. */
  deposit_state: 'unsent' | 'sending' | 'sent';
  created_at_unix: number;
  expires_at_unix: number | null;
  completed_at_unix: number | null;
};

const ERRORS: Record<string, string> = {
  amount_must_be_positive: 'Enter an amount above zero.',
  amount_required: 'Enter an amount above zero.',
  account_number_must_be_10_digits: 'Account numbers are 10 digits.',
  bank_code_required: 'Pick a bank first.',
  bank_name_unresolved: "Couldn't confirm that account — check the number and bank.",
  destination_required: 'Pick who to pay first.',
  beneficiary_not_found: 'That saved account is gone — pick another.',
  kyc_upgrade_required: 'kyc', // sentinel — caller opens the KYC sheet
  sign_in_required: 'Sign in to withdraw.',
  app_session_required: 'Your session expired — log in again.',
  amount_below_minimum: 'The minimum withdrawal is ₦100.',
  payment_auth_invalid: 'That confirmation expired — try again.',
  credential_rejected: "The passkey didn't match — try again.",
  linq_unavailable: 'Withdrawals are not available right now.',
  linq_provider_unavailable: 'The withdrawal service is busy — try again in a moment.',
  linq_rate_limited: 'Too many attempts — wait a minute and try again.',
  wallet_not_linked: 'Set up your wallet before you pay.',
  offramp_send_unavailable: 'Withdrawals are not available right now.',
  offramp_send_rejected: "Your wallet didn't approve this transfer.",
  offramp_not_sendable: 'This transfer expired. Start it again.',
  stellar_mainnet_unavailable: 'The network is busy — try again in a moment.',
  pin_not_set: 'Set a payment PIN first.',
  pin_locked: 'Too many wrong PINs — locked for 15 minutes.',
  incorrect_pin: 'Incorrect PIN. Try again.',
};

function message(data: { error?: string; message?: string } | undefined): string {
  if (data?.error === 'linq_rejected' && data.message) return data.message;
  if (data?.error === 'offramp_invalid_input' && data.message && ERRORS[data.message]) {
    return ERRORS[data.message];
  }
  return (data?.error && ERRORS[data.error]) || 'Something went wrong. Try again.';
}

/** API failure with the raw code kept — the PIN pad branches on it. */
export class OfframpApiError extends Error {
  constructor(
    text: string,
    public code?: string,
    public detail?: string,
  ) {
    super(text);
  }
}

async function parse<T>(response: Response): Promise<T> {
  if (response.ok) return (await response.json()) as T;
  const data = (await response.json().catch(() => undefined)) as
    | { error?: string; message?: string }
    | undefined;
  throw new OfframpApiError(message(data), data?.error, data?.message);
}

function post(path: string, body: unknown): Promise<Response> {
  return fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Sell-side quote: how many naira X USDC fetches right now. */
export async function quoteOfframp(amountStablecoin: number): Promise<OfframpQuote> {
  return parse(
    await fetch(`/offramp/quote?amount_stablecoin=${encodeURIComponent(amountStablecoin)}`),
  );
}

let banksCache: Bank[] | undefined;

/** The Nigerian bank list, cached for the session (the server caches too). */
export async function listBanks(): Promise<Bank[]> {
  if (banksCache) return banksCache;
  const data = await parse<{ data: Bank[] }>(await fetch('/offramp/banks'));
  banksCache = data.data;
  return banksCache;
}

export async function listBeneficiaries(): Promise<Beneficiary[]> {
  return parse(await fetch('/offramp/beneficiaries'));
}

/**
 * Verify-then-save (Spenda's verifyBeneficiary): the backend resolves the
 * account through the bank and returns the confirmed name. A typed name
 * never enters the system.
 */
export async function createBeneficiary(
  bankCode: string,
  accountNumber: string,
): Promise<Beneficiary> {
  return parse(
    await post('/offramp/beneficiaries', {
      bank_code: bankCode,
      account_number: accountNumber,
    }),
  );
}

/**
 * The money ceremony: authorize (server re-verifies the payee and mints a
 * passkey challenge bound to this exact amount + destination), sign it with
 * the platform passkey, then create the order from the signed intent.
 * Throws PasskeyCancelled when the user dismisses the prompt.
 */
export async function createOfframpOrder(input: {
  amountStablecoin: number;
  beneficiaryId: string;
  idempotencyKey: string;
}): Promise<OfframpOrder> {
  const authorized = await authorizeOfframp(input);
  const credential = await signChallenge(authorized.publicKey);
  return parse(
    await post('/offramp/orders', {
      authorization_id: authorized.authorization_id,
      credential,
    }),
  );
}

/** Step 1 alone — for the PIN path, which confirms without a passkey. */
export async function authorizeOfframp(input: {
  amountStablecoin: number;
  beneficiaryId: string;
  idempotencyKey: string;
}): Promise<{
  authorization_id: string;
  publicKey: { challenge: string; allowCredentials?: { id: string }[] };
}> {
  return parse(
    await post('/offramp/orders/authorize', {
      amount_stablecoin: input.amountStablecoin,
      beneficiary_id: input.beneficiaryId,
      idempotency_key: input.idempotencyKey,
    }),
  );
}

export type PreparedPayment = {
  order: OfframpOrder;
  publicKey: { challenge: string; allowCredentials?: { id: string }[] };
};

/**
 * Creates the order and the exact transfer the passkey will approve. Moves
 * no money, so it can run while the user is still reading the review.
 */
export async function preparePayment(input: {
  amountStablecoin: number;
  beneficiaryId: string;
}): Promise<PreparedPayment> {
  return parse(
    await post('/offramp/orders/prepare', {
      amount_stablecoin: input.amountStablecoin,
      beneficiary_id: input.beneficiaryId,
      idempotency_key: crypto.randomUUID(),
    }),
  );
}

/**
 * Sends a prepared payment with the passkey's approval. Throws an
 * OfframpApiError with a `code` only when the server says no money moved.
 * Anything less certain comes back as an order that isn't `sent` yet.
 */
export async function sendPayment(
  order: OfframpOrder,
  credential: Record<string, unknown>,
): Promise<OfframpOrder> {
  try {
    return await parse<OfframpOrder>(await post(`/offramp/orders/${order.id}/send`, { credential }));
  } catch (error) {
    if (error instanceof OfframpApiError && error.code && error.code !== 'registration_failed') {
      throw error;
    }
    // The answer got lost, which says nothing about the money: look.
    return getOfframp(order.id).then(
      (seen) => (seen.deposit_state === 'unsent' ? { ...seen, deposit_state: 'sending' } : seen),
      () => ({ ...order, deposit_state: 'sending' }),
    );
  }
}

export async function getOfframp(id: string): Promise<OfframpOrder> {
  return parse(await fetch(`/offramp/orders/${id}`));
}

export async function refreshOfframp(id: string): Promise<OfframpOrder> {
  return parse(await fetch(`/offramp/orders/${id}/refresh`, { method: 'POST' }));
}
