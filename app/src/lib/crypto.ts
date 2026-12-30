// Wallets outside Hie: checking an address, and the ones the user has named.

import { parse, post, type MemoType, type Payee } from './transfers';

export type SavedAddress = {
  id: string;
  address: string;
  label: string;
  /** Empty when there is none. */
  memo: string;
  memo_type: MemoType | '';
};

export type CheckedAddress = Payee & { memoRequired: boolean };

/** Checks an address can receive USDC. Throws with the reason when it can't. */
export async function checkAddress(address: string): Promise<CheckedAddress> {
  const found = await parse<{
    address: string;
    tag: string | null;
    memo_required: boolean;
    muxed_id: string | null;
  }>(
    await fetch(`/crypto/recipients/${encodeURIComponent(address)}`),
  );
  return {
    address: found.address,
    tag: found.tag ?? undefined,
    memoRequired: found.memo_required,
    ...(found.muxed_id ? { memo: found.muxed_id, memoType: 'muxed' as const } : {}),
  };
}

export async function listSaved(): Promise<SavedAddress[]> {
  return parse(await fetch('/crypto/saved-addresses'));
}

export async function saveAddress(to: Payee, label: string): Promise<SavedAddress> {
  return parse(
    await post('/crypto/saved-addresses', {
      address: to.address,
      memo: to.memo,
      memo_type: to.memoType,
      label,
    }),
  );
}

export async function removeSaved(id: string): Promise<void> {
  const response = await fetch(`/crypto/saved-addresses/${id}`, { method: 'DELETE' });
  if (!response.ok) throw new Error("Couldn't remove it. Try again.");
}

/** The address in pasted or scanned text: bare, or inside a wallet's QR link. */
export function readAddress(text: string): string {
  const value = text.trim();
  const inLink = /[?&]destination=([A-Za-z0-9]+)/.exec(value)?.[1];
  return inLink ?? value.replace(/^(web\+)?stellar:/i, '').split('?')[0]!.trim();
}

/** The memo in a wallet's QR link, and its kind when the link says. */
export function readLinkMemo(text: string): { memo: string; type?: 'text' | 'id' } | undefined {
  const params = new URLSearchParams(text.split('?')[1] ?? '');
  const memo = params.get('memo');
  if (!memo) return undefined;
  const type = params.get('memo_type')?.toUpperCase();
  return { memo, type: type === 'MEMO_ID' ? 'id' : type === 'MEMO_TEXT' ? 'text' : undefined };
}

/** Exchanges mostly use numbers. A leading 0 only survives as text. */
export const isMemoId = (memo: string) =>
  /^(0|[1-9]\d{0,19})$/.test(memo) && BigInt(memo) < 2n ** 64n;

export const memoFits = (memo: string) => new TextEncoder().encode(memo).length <= 28;
