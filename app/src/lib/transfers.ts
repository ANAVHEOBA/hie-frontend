// Hie tag payments: USDC from this wallet to another Hie user's, approved with
// one passkey tap. Prepared while the user reads the review, like bank sends.

export type Person = { tag: string };

/** Someone to pay: a Hie user, or a wallet outside Hie. */
export type Payee = {
  tag?: string;
  address?: string;
  label?: string;
  /** How an exchange knows whose deposit it is. */
  memo?: string;
  memoType?: MemoType;
};

/** 'muxed' is the number inside an `M…` address. */
export type MemoType = 'text' | 'id' | 'muxed';

export const shortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

export const payeeName = (payee: Payee) =>
  payee.tag ? `@${payee.tag}` : payee.label || shortAddress(payee.address ?? '');

export const transferName = (transfer: { tag: string | null; address?: string | null }) =>
  transfer.tag
    ? `@${transfer.tag}`
    : transfer.address
      ? shortAddress(transfer.address)
      : 'a Hie user';

export type Contact = Person & {
  /** How many times the user has paid them. */
  sent_count: number;
  last_at_unix: number;
};

export type TagTransfer = {
  id: string;
  direction: 'sent' | 'received';
  /** 'returned': an exchange couldn't be paid, and the money is back. */
  state: 'unsent' | 'sending' | 'sent' | 'returned';
  /** The other person, when they are on Hie. */
  tag: string | null;
  /** The wallet paid, when it is outside Hie. */
  address?: string | null;
  memo?: string | null;
  amount_usdc: string;
  note: string | null;
  category: string | null;
  tx_hash: string | null;
  created_at_unix: number;
  /** Taken by a family member, who approved it; not sent by the owner. */
  family?: boolean;
  /** A share of a split link. */
  split?: boolean;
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
  address_invalid: "This address isn't correct. Copy it again.",
  address_not_stellar: "This isn't a Stellar address. Ask for their Stellar one.",
  address_own: "That's your own wallet.",
  address_not_active: "This wallet isn't active yet. Its owner has to set it up first.",
  address_no_usdc: "This wallet can't receive USDC yet. Its owner has to add USDC first.",
  address_hie: "This is Hie's own address. To pay someone on Hie, use their tag.",
  memo_required: 'This wallet needs a memo. Copy it from where you got the address.',
  memo_invalid: "This memo isn't correct. Copy it again.",
  memo_not_supported: "This kind of wallet can't take a memo. Leave it empty.",
  address_not_wallet: "This is a token's address, not a wallet.",
  label_invalid: 'Use a name of 1 to 30 characters.',
  too_many_saved: 'You have saved the most addresses you can.',
  family_limit_invalid: 'The smallest limit is $1.',
  family_period_invalid: 'Choose a day, a week or a month.',
  family_name_invalid: 'Keep the name under 20 characters.',
  family_already_added: 'You have already added this person.',
  family_full: 'You can add up to 5 people.',
  family_no_passkey: "They haven't set up a passkey yet. Ask them to open Hie and set one up.",
  family_busy: 'Your last change is still going through. Try again in a moment.',
  family_paused: 'This is paused for now.',
  family_not_paused: 'This is already on.',
  family_no_new_passkey: 'There is no new phone to allow.',
  family_passkey_not_allowed: "This phone isn't allowed yet. Ask them to allow it in their Hie app.",
  family_balance_low: "There isn't enough money in their wallet right now.",
  family_limit_reached: "That's more than you can take right now.",
  family_access_ended: 'You can no longer take money from this wallet.',
  split_people_invalid: 'Choose 2 to 50 people.',
  split_share_too_small: 'Each person should get at least $0.10.',
  split_period_invalid: 'Choose 1 to 7 days.',
  split_already_made: 'You have already made this link.',
  split_too_many: 'You can have 5 open links at once. Stop one first.',
  split_money_promised: 'Your other split links still need some of your balance.',
  split_not_open: 'This link has already ended.',
  split_own_link: "This is your own link, so you can't join it.",
  split_full: 'Someone just took the last place.',
  split_expired: 'This link has ended.',
  split_cancelled: 'This link was stopped.',
  earn_amount_invalid: 'Type an amount above zero.',
  earn_deposit_too_small: 'The smallest amount to add is $1.',
  earn_money_promised: 'Your split links still need some of your balance.',
  earn_paused: "Earn isn't taking new money right now. Try again later.",
  earn_not_enough: "That's more than you have in Earn.",
  earn_money_lent_out: 'Too much of the money is lent out right now. Take out less, or try again later.',
  earn_busy: 'Your last move is still going through. Try again in a moment.',
  earn_already_made: 'You have already done this one.',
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

export async function parse<T>(response: Response): Promise<T> {
  if (response.ok) return (await response.json()) as T;
  const data = (await response.json().catch(() => undefined)) as { error?: string } | undefined;
  if (data?.error) throw new TransferApiError(data.error);
  throw new Error('Something went wrong. Try again.');
}

export const post = (path: string, body: unknown, options?: RequestInit) =>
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

/** Every payment in and out, latest first. */
export async function listTransfers(): Promise<TagTransfer[]> {
  return parse(await fetch('/transfers'));
}

export async function getTransfer(id: string): Promise<TagTransfer> {
  return parse(await fetch(`/transfers/${id}`));
}

/** Gets the exact transfer ready to approve. Moves no money. */
export async function prepareTransfer(input: {
  to: Payee;
  amountUsdc: string;
  note: string;
  category: string;
}): Promise<PreparedTransfer> {
  return parse(
    await post(input.to.tag ? '/transfers/prepare' : '/crypto/intents', {
      ...(input.to.tag ? { tag: input.to.tag } : {
            address: input.to.address,
            memo: input.to.memo,
            memo_type: input.to.memoType,
          }),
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

/**
 * Follows a payment the network was slow to confirm. Gives back how it ended,
 * or undefined once `stopped` says nobody is waiting.
 */
export async function followTransfer(
  id: string,
  stopped: () => boolean,
): Promise<TagTransfer | undefined> {
  // `unsent` only means "it failed" once the server has had it as sending.
  let seenSending = false;
  while (!stopped()) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const seen = await getTransfer(id).catch(() => undefined);
    if (seen?.state === 'sent' || seen?.state === 'returned') return seen;
    if (seen?.state === 'sending') seenSending = true;
    if (seen?.state === 'unsent' && seenSending) return seen;
  }
  return undefined;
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
