// Hie answers on two addresses with the same passkeys. They belong to the first
// address; public/.well-known/webauthn lets the second use them too.
const PASSKEY_HOST = 'hie-frontend-alpha.vercel.app';
const SECOND_HOST = 'usehie.xyz';

/**
 * Some browsers (Firefox, older ones) can't use a passkey on a second address.
 * Send those to the first, where every browser can. True when leaving.
 */
export async function leaveIfPasskeysCantWork(): Promise<boolean> {
  if (window.location.hostname !== SECOND_HOST) return false;
  const api = window.PublicKeyCredential as unknown as
    | { getClientCapabilities?: () => Promise<Record<string, boolean>> }
    | undefined;
  const can = await api?.getClientCapabilities?.().catch(() => undefined);
  if (can?.relatedOrigins) return false;
  window.location.replace(`https://${PASSKEY_HOST}${window.location.pathname}${window.location.search}`);
  return true;
}
