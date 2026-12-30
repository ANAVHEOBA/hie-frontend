// Browser WebAuthn client for HieBackend's webauthn-rs endpoints.
// webauthn-rs speaks base64url (no padding) JSON; the browser API speaks
// ArrayBuffers — these helpers translate both directions.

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

async function post(path: string, body?: unknown): Promise<Response> {
  return fetch(path, {
    method: 'POST',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}


// A passkey ceremony that just succeeded is proof of presence: let the
// app's lock screen wave this tab through instead of asking twice.
function markUnlocked(): void {
  try {
    sessionStorage.setItem('hie-unlocked', '1');
  } catch {
    /* private browsing */
  }
}

export class WebauthnError extends Error {
  constructor(
    message: string,
    public cancelled = false,
  ) {
    super(message);
  }
}

function asWebauthnError(error: unknown): WebauthnError {
  if (error instanceof Error && error.name === 'NotAllowedError') {
    return new WebauthnError('Passkey prompt was cancelled.', true);
  }
  return new WebauthnError('Passkey ceremony failed.');
}

/** Registers a passkey for the signed-in user (requires a Google session). */
export async function createPasskey(): Promise<void> {
  const start = await post('/auth/passkeys/register/start');
  if (!start.ok) throw new WebauthnError('Could not start passkey setup.');
  const { registration_id, publicKey } = await start.json();

  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.create({
      publicKey: {
        ...publicKey,
        challenge: toBuffer(publicKey.challenge),
        user: { ...publicKey.user, id: toBuffer(publicKey.user.id) },
        excludeCredentials: publicKey.excludeCredentials?.map(
          (entry: { id: string }) => ({ ...entry, id: toBuffer(entry.id) }),
        ),
        // Pin creation to this device's own authenticator (Face ID /
        // Touch ID). Without this, iOS offers "another device" — the QR
        // and security-key sheet — which is never what signup means.
        authenticatorSelection: {
          ...(publicKey.authenticatorSelection as object | undefined),
          authenticatorAttachment: 'platform',
          residentKey: 'required',
          userVerification: 'required',
        },
      },
    })) as PublicKeyCredential | null;
  } catch (error) {
    throw asWebauthnError(error);
  }
  if (!credential) throw new WebauthnError('No passkey was created.');
  // A platform-attached ceremony proves this device holds the passkey —
  // remember it so the app stops routing toward device enrollment.
  if (credential.authenticatorAttachment === 'platform') {
    try {
      localStorage.setItem('hie-device-passkey', '1');
    } catch {
      /* private browsing */
    }
  }


  const response = credential.response as AuthenticatorAttestationResponse;
  const finish = await post('/auth/passkeys/register/finish', {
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
  });
  if (!finish.ok) throw new WebauthnError('Passkey setup was not accepted.');
  markUnlocked();
}

/**
 * Usernameless sign-in (the Ult/Privy shape): no identifier at all — the
 * challenge goes out with an empty allow-list, the browser offers whatever
 * passkey it holds for this domain, and the credential's userHandle tells the
 * server who signed in. Platform passkeys (Touch ID / iCloud, Android) are
 * always discoverable; if the authenticator has none, this throws and the
 * caller falls back to the email flow below.
 */
export async function signInWithDiscoverablePasskey(): Promise<void> {
  const start = await post('/auth/passkeys/login/start-discoverable');
  if (!start.ok) throw new WebauthnError('Could not start passkey sign-in.');
  const { challenge_id, publicKey } = await start.json();

  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.get({
      publicKey: {
        ...publicKey,
        challenge: toBuffer(publicKey.challenge),
        allowCredentials: publicKey.allowCredentials?.map(
          (entry: { id: string }) => ({ ...entry, id: toBuffer(entry.id) }),
        ),
      },
    })) as PublicKeyCredential | null;
  } catch (error) {
    throw asWebauthnError(error);
  }
  if (!credential) throw new WebauthnError('No passkey was provided.');
  // A platform-attached ceremony proves this device holds the passkey —
  // remember it so the app stops routing toward device enrollment.
  if (credential.authenticatorAttachment === 'platform') {
    try {
      localStorage.setItem('hie-device-passkey', '1');
    } catch {
      /* private browsing */
    }
  }


  const response = credential.response as AuthenticatorAssertionResponse;
  const finish = await post('/auth/passkeys/login/finish-discoverable', {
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
  });
  if (!finish.ok) throw new WebauthnError('Passkey sign-in failed.');
  markUnlocked();
}

/**
 * Register the account's OTHER passkey (e.g. a phone) as an on-chain wallet
 * signer, so it can authorize payments. The browser must hold the passkey that
 * ALREADY controls the wallet — that key signs the on-chain `add_signer`. The
 * new key's private material is never touched here, only its public key, which
 * the server already has. Returns the submitted transaction hash.
 */
export async function addSignerForOtherDevice(): Promise<{ txHash: string }> {
  const start = await post('/wallet/signers/prepare');
  if (!start.ok) {
    throw new WebauthnError(
      start.status === 409
        ? 'No other device to add — this account has only one passkey.'
        : `Could not prepare the signer (${start.status}).`,
    );
  }
  const { auth_entry_xdr, public_key } = await start.json();

  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.get({
      publicKey: {
        ...public_key,
        challenge: toBuffer(public_key.challenge),
        allowCredentials: public_key.allowCredentials?.map(
          (entry: { id: string }) => ({ ...entry, id: toBuffer(entry.id) }),
        ),
      },
    })) as PublicKeyCredential | null;
  } catch (error) {
    throw asWebauthnError(error);
  }
  if (!credential) throw new WebauthnError('No passkey was provided.');

  const response = credential.response as AuthenticatorAssertionResponse;
  const finish = await post('/wallet/signers', {
    auth_entry_xdr,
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
  });
  if (!finish.ok) {
    throw new WebauthnError(`Adding the signer failed (${finish.status}).`);
  }
  const { tx_hash } = await finish.json();
  return { txHash: tx_hash };
}

/** Signs in with an existing passkey; the email identifies the account. */
export async function signInWithPasskey(email: string): Promise<void> {
  const start = await post('/auth/passkeys/login/start', { email });
  if (!start.ok) throw new WebauthnError('No passkey found for that email.');
  const { challenge_id, publicKey } = await start.json();

  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.get({
      publicKey: {
        ...publicKey,
        challenge: toBuffer(publicKey.challenge),
        allowCredentials: publicKey.allowCredentials?.map(
          (entry: { id: string }) => ({ ...entry, id: toBuffer(entry.id) }),
        ),
      },
    })) as PublicKeyCredential | null;
  } catch (error) {
    throw asWebauthnError(error);
  }
  if (!credential) throw new WebauthnError('No passkey was provided.');
  // A platform-attached ceremony proves this device holds the passkey —
  // remember it so the app stops routing toward device enrollment.
  if (credential.authenticatorAttachment === 'platform') {
    try {
      localStorage.setItem('hie-device-passkey', '1');
    } catch {
      /* private browsing */
    }
  }


  const response = credential.response as AuthenticatorAssertionResponse;
  const finish = await post('/auth/passkeys/login/finish', {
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
  });
  if (!finish.ok) throw new WebauthnError('Passkey sign-in failed.');
  markUnlocked();
}

// ---------------------------------------------------------------------------
// One-time wallet signer-rule recovery.
//
// Fixes a wallet whose Default rule became 2-of-2 so each key can pay alone.
// It runs across two origins: the original key approves in Brave (localhost),
// the phone key approves at the prod site. Each browser POSTs to its own
// backend; the backends share one stored transaction per step through the
// database. The page just reports the step and collects one approval at a time.
// ---------------------------------------------------------------------------

export type ReconfigState = {
  step: number;
  done: boolean;
  publicKey?: {
    challenge: string;
    rpId?: string;
    timeout?: number;
    userVerification?: string;
    allowCredentials?: { type: string; id: string }[];
  };
  needed: string[];
  message: string;
  tx_hash?: string;
};

/** Current recovery step and the challenge this device should sign (if any). */
export async function reconfigPrepare(): Promise<ReconfigState> {
  const res = await post('/wallet/reconfig/prepare');
  if (!res.ok) {
    throw new WebauthnError(
      res.status === 401
        ? 'Please sign in first, then reopen this page.'
        : `Could not load the recovery status (${res.status}).`,
    );
  }
  return res.json();
}

/**
 * Approve the current step with whichever passkey this device holds. The
 * browser is handed both keys' ids; it can only produce an assertion for the
 * one bound to this origin. Returns the updated recovery state.
 */
export async function reconfigApprove(
  publicKey: NonNullable<ReconfigState['publicKey']>,
): Promise<ReconfigState> {
  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.get({
      publicKey: {
        ...publicKey,
        challenge: toBuffer(publicKey.challenge),
        allowCredentials: publicKey.allowCredentials?.map(
          (entry: { id: string }) => ({ ...entry, id: toBuffer(entry.id) }),
        ),
      },
    })) as PublicKeyCredential | null;
  } catch (error) {
    throw asWebauthnError(error);
  }
  if (!credential) throw new WebauthnError('No passkey was provided.');

  const response = credential.response as AuthenticatorAssertionResponse;
  const res = await post('/wallet/reconfig/sign', {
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
  });
  if (!res.ok) {
    throw new WebauthnError(
      res.status === 403
        ? 'This key is not one of the wallet keys for this step.'
        : `Approval was not accepted (${res.status}).`,
    );
  }
  return res.json();
}
