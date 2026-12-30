// Hie tag payments: USDC from this wallet to another Hie user's, approved with
// one passkey tap. Prepared while the user reads the review, like bank sends.

export type Person = { tag: string };

export type Contact = Person & {
  /** How many times the user has paid them. */
  sent_count: number;
  last_at_unix: number;
};

export type TagTransfer = {
  id: string;
  direction: 'sent' | 'received';
  state: 'unsent' | 'sending' | 'sent';
  /** The other person. */
  tag: string | null;
  amount_usdc: string;
  note: string | null;
  category: string | null;
  tx_hash: string | null;
  created_at_unix: number;
};

export type PreparedTransfer = {
  transfer: TagTransfer;
  publicKey: { challenge: string; allowCredentials?: { id: string }[] };
};

const ERRORS: Record<string, string> = {
  own_tag: "That's your own tag.",
  username_not_found: 'Nobody has that Hie tag.',
  amount_too_small: 'The smallest amount is 0.01 USDC.',
  insufficient_balance: "You don't have enough USDC for this.",
  note_too_long: 'Keep the remark under 60 characters.',
  sign_in_required: 'Your session expired. Log in again.',
  wallet_not_linked: 'Set up your wallet before you pay.',
  payment_authorization_required: 'Set up a passkey before you pay.',
  payment_authorization_invalid: 'That confirmation expired. Start again.',
  credential_rejected: "The passkey didn't match. Try again.",
  transfer_not_found: "We couldn't find that transfer.",
  transfer_rate_limited: 'Too many tries. Wait a few minutes.',
  offramp_send_unavailable: 'Payments are not available right now.',
  offramp_send_rejected: "Your wallet didn't approve this transfer.",
  stellar_mainnet_unavailable: 'The network is busy. Try again in a moment.',
};

/** The server answered, and said no. */
export class TransferApiError extends Error {
  constructor(public code: string) {
    super(ERRORS[code] ?? 'Something went wrong. Try again.');
  }
}

async function parse<T>(response: Response): Promise<T> {
  if (response.ok) return (await response.json()) as T;
  const data = (await response.json().catch(() => undefined)) as { error?: string } | undefined;
  if (data?.error) throw new TransferApiError(data.error);
  throw new Error('Something went wrong. Try again.');
}

const post = (path: string, body: unknown, options?: RequestInit) =>
  fetch(path, {
    ...options,
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

/** Who owns exactly this tag, or undefined when nobody does. */
export async function findPerson(tag: string): Promise<Person | undefined> {
  try {
    return await parse(await fetch(`/transfers/recipients/${encodeURIComponent(tag)}`));
  } catch (error) {
    if (error instanceof TransferApiError && error.code === 'username_not_found') return undefined;
    throw error;
  }
}

/** Everyone the user has paid or been paid by, latest first. */
export async function listPeople(): Promise<Contact[]> {
  return parse(await fetch('/transfers/people'));
}

export async function getTransfer(id: string): Promise<TagTransfer> {
  return parse(await fetch(`/transfers/${id}`));
}

/** Gets the exact transfer ready to approve. Moves no money. */
export async function prepareTransfer(input: {
  tag: string;
  amountUsdc: string;
  note: string;
  category: string;
}): Promise<PreparedTransfer> {
  return parse(
    await post('/transfers/prepare', {
      tag: input.tag,
      amount_usdc: input.amountUsdc,
      note: input.note,
      category: input.category,
    }),
  );
}

/**
 * Sends a prepared transfer. Throws a TransferApiError only when the server
 * says no money moved; anything less certain comes back as `sending`.
 */
export async function sendTransfer(
  transfer: TagTransfer,
  credential: Record<string, unknown>,
): Promise<TagTransfer> {
  try {
    // `keepalive`: closing the page right after approving must not stop it.
    return await parse(
      await post(`/transfers/${transfer.id}/send`, { credential }, { keepalive: true }),
    );
  } catch (error) {
    // `registration_failed` is the server's own storage error: not a "no".
    if (error instanceof TransferApiError && error.code !== 'registration_failed') throw error;
    // The answer got lost, which says nothing about the money: look.
    return getTransfer(transfer.id).then(
      (seen) => (seen.state === 'unsent' ? { ...seen, state: 'sending' as const } : seen),
      () => ({ ...transfer, state: 'sending' as const }),
    );
  }
}

const TAG = /^[A-Za-z][A-Za-z0-9_]{2,19}$/;

/** "@bola", "bola", or a Hie QR link, as a bare tag. */
export function readTag(text: string): string | undefined {
  const value = text.trim();
  let tag = value.replace(/^@/, '');
  if (/^https?:/i.test(value)) {
    try {
      tag = new URL(value).searchParams.get('to') ?? '';
    } catch {
      return undefined;
    }
  }
  return TAG.test(tag) ? tag : undefined;
}
