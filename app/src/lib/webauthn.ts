// Minimal WebAuthn assertion helper for in-app money authorization (the
// backend's offramp authorize/create pair). Same base64url<->buffer
// conventions as the login page's lib.

function toBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function toBase64Url(buffer: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export class PasskeyCancelled extends Error {}

/**
 * Runs the passkey ceremony for a server-issued challenge (webauthn-rs
 * RequestChallengeResponse, i.e. `{ publicKey: {...} }`) and returns the
 * credential JSON the backend's finish step expects.
 */
export async function signChallenge(publicKey: {
  challenge: string;
  allowCredentials?: { id: string }[];
  [key: string]: unknown;
}): Promise<Record<string, unknown>> {
  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.get({
      publicKey: {
        ...publicKey,
        challenge: toBuffer(publicKey.challenge),
        allowCredentials: publicKey.allowCredentials?.map((entry) => ({
          ...entry,
          type: 'public-key' as const,
          id: toBuffer(entry.id),
        })),
      } as PublicKeyCredentialRequestOptions,
    })) as PublicKeyCredential | null;
  } catch (error) {
    if (error instanceof Error && error.name === 'NotAllowedError') {
      throw new PasskeyCancelled('Passkey prompt was cancelled.');
    }
    throw new Error('Passkey ceremony failed.');
  }
  if (!credential) throw new Error('No passkey was provided.');

  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: 'public-key',
    extensions: {},
    response: {
      authenticatorData: toBase64Url(response.authenticatorData),
      clientDataJSON: toBase64Url(response.clientDataJSON),
      signature: toBase64Url(response.signature),
      userHandle: response.userHandle ? toBase64Url(response.userHandle) : null,
    },
  };
}
