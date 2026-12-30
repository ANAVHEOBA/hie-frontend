// Wallets outside Hie: checking an address, and the ones the user has named.

import { parse, post, type Payee } from './transfers';

export type SavedAddress = { id: string; address: string; label: string };

/** Checks an address can receive USDC. Throws with the reason when it can't. */
export async function checkAddress(address: string): Promise<Payee> {
  const found = await parse<{ address: string; tag: string | null }>(
    await fetch(`/crypto/recipients/${encodeURIComponent(address)}`),
  );
  return { address: found.address, tag: found.tag ?? undefined };
}

export async function listSaved(): Promise<SavedAddress[]> {
  return parse(await fetch('/crypto/saved-addresses'));
}

export async function saveAddress(address: string, label: string): Promise<SavedAddress> {
  return parse(await post('/crypto/saved-addresses', { address, label }));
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
