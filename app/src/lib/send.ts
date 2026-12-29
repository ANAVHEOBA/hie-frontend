// Recipient resolution for the unified Send flow (Spenda's TransferType
// rails: Hie tag / bank account / stablecoin address).

export type HieUser = { username: string; contract_address: string };

/** Look up a Hie tag. Returns null when nobody owns it. */
export async function lookupUser(username: string): Promise<HieUser | null> {
  const response = await fetch(`/users/${encodeURIComponent(username)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Lookup failed — try again.');
  return (await response.json()) as HieUser;
}

/** Stellar account (G…) or contract (C…) address — 56-char strkey. */
export function isStellarAddress(value: string): boolean {
  return /^[GC][A-Z2-7]{55}$/.test(value.trim());
}
