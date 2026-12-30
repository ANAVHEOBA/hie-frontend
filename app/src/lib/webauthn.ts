import { createSignal } from 'solid-js';
// Minimal WebAuthn assertion helper for in-app money authorization (the
// backend's offramp authorize/create pair). Same base64url<->buffer
// conventions as the login page's lib.

import { me } from './me';
import { markLocalPasskey, passkeyLabel } from './passkeyDevice';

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

// True while a system passkey prompt is up. Some platforms hide the page
// behind it, which must not count as the user leaving the app.
const [promptOpen, setPromptOpen] = createSignal(false);
export { promptOpen };

async function withPrompt<T>(ask: () => Promise<T>): Promise<T> {
  setPromptOpen(true);
  try {
    return await ask();
  } finally {
    setPromptOpen(false);
  }
}

export class PasskeyCancelled extends Error {}
/** The browser refused to open its prompt without a fresh tap. */
export class PasskeyNeedsTap extends Error {}

// Nobody can read and dismiss a system prompt this fast: a rejection
// quicker than this means the browser never showed one.
const PROMPT_REFUSED_MS = 400;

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
    credential = (await withPrompt(() => navigator.credentials.get({
      publicKey: {
        ...publicKey,
        challenge: toBuffer(publicKey.challenge),
        allowCredentials: publicKey.allowCredentials?.map((entry) => ({
          ...entry,
          type: 'public-key' as const,
          id: toBuffer(entry.id),
        })),
      } as PublicKeyCredentialRequestOptions,
    }))) as PublicKeyCredential | null;
  } catch (error) {
    if (error instanceof Error && error.name === 'NotAllowedError') {
      throw new PasskeyCancelled('Passkey prompt was cancelled.');
    }
    throw new Error('Passkey ceremony failed.');
  }
  if (!credential) throw new Error('No passkey was provided.');
  if (credential.authenticatorAttachment === 'platform') markLocalPasskey();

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

/**
 * Enrolls a passkey on THIS device for the signed-in user — the fix for
 * "my passkey lives on my laptop, so my phone offers a QR code instead of
 * Face ID". The backend excludes existing credentials, so the OS creates
 * a fresh local key; from then on sign-in and payments use it directly.
 */
export async function addDevicePasskey(): Promise<void> {
  const start = await fetch('/auth/passkeys/add/start', { method: 'POST' });
  if (!start.ok) throw new Error('Could not start passkey setup.');
  const { registration_id, publicKey } = (await start.json()) as {
    registration_id: string;
    publicKey: {
      challenge: string;
      user: { id: string; [key: string]: unknown };
      excludeCredentials?: { id: string }[];
      [key: string]: unknown;
    };
  };

  let credential: PublicKeyCredential | null;
  const askedAt = performance.now();
  try {
    credential = (await withPrompt(() => navigator.credentials.create({
      publicKey: {
        ...publicKey,
        challenge: toBuffer(publicKey.challenge),
        user: { ...publicKey.user, ...passkeyLabel(me()), id: toBuffer(publicKey.user.id) },
        excludeCredentials: publicKey.excludeCredentials?.map((entry) => ({
          ...entry,
          type: 'public-key' as const,
          id: toBuffer(entry.id),
        })),
        // This enrollment exists to bind THIS phone's Face ID — platform
        // only, so iOS never shows the QR / security-key hand-off here.
        authenticatorSelection: {
          ...(publicKey.authenticatorSelection as object | undefined),
          authenticatorAttachment: 'platform',
          residentKey: 'required',
          userVerification: 'required',
        },
      } as PublicKeyCredentialCreationOptions,
    }))) as PublicKeyCredential | null;
  } catch (error) {
    // The server excludes the account's existing passkeys, so this error
    // means the device already holds one: nothing left to set up.
    if (error instanceof Error && error.name === 'InvalidStateError') {
      markLocalPasskey();
      return;
    }
    if (error instanceof Error && error.name === 'NotAllowedError') {
      if (performance.now() - askedAt < PROMPT_REFUSED_MS) {
        throw new PasskeyNeedsTap('The browser needs a tap to open the passkey prompt.');
      }
      throw new PasskeyCancelled('Passkey setup was cancelled.');
    }
    throw new Error('Passkey setup failed.');
  }
  if (!credential) throw new Error('No passkey was created.');

  const response = credential.response as AuthenticatorAttestationResponse;
  const finish = await fetch('/auth/passkeys/add/finish', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      registration_id,
      credential: {
        id: credential.id,
        rawId: toBase64Url(credential.rawId),
        type: 'public-key',
        extensions: {},
        response: {
          attestationObject: toBase64Url(response.attestationObject),
          clientDataJSON: toBase64Url(response.clientDataJSON),
        },
      },
    }),
  });
  if (!finish.ok) throw new Error('Passkey setup was not accepted.');
  markLocalPasskey();
}

/**
 * Unlock the lock screen with a passkey: a passkey login for the account
 * that is locked. Naming the account matters: an open-ended login accepts any
 * Hie passkey on the device, and would silently switch to its account.
 */
export async function unlockWithPasskey(): Promise<void> {
  const email = me()?.email;
  if (!email) throw new Error('This account can only be unlocked with its PIN.');
  const start = await fetch('/auth/passkeys/login/start', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!start.ok) throw new Error('Could not start the passkey check.');
  const { challenge_id, publicKey } = (await start.json()) as {
    challenge_id: string;
    publicKey: Omit<PublicKeyCredentialRequestOptions, 'challenge' | 'allowCredentials'> & {
      challenge: string;
      allowCredentials?: { id: string }[];
    };
  };

  let credential: PublicKeyCredential | null;
  try {
    credential = (await withPrompt(() => navigator.credentials.get({
      publicKey: {
        ...publicKey,
        challenge: toBuffer(publicKey.challenge),
        allowCredentials: publicKey.allowCredentials?.map((entry) => ({
          ...entry,
          type: 'public-key' as const,
          id: toBuffer(entry.id),
        })),
      },
    }))) as PublicKeyCredential | null;
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError')) {
      throw new PasskeyCancelled();
    }
    throw error;
  }
  if (!credential) throw new PasskeyCancelled();
  if (credential.authenticatorAttachment === 'platform') markLocalPasskey();

  const response = credential.response as AuthenticatorAssertionResponse;
  const finish = await fetch('/auth/passkeys/login/finish', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      challenge_id,
      credential: {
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
      },
    }),
  });
  if (!finish.ok) throw new Error('The passkey was not accepted.');
}
