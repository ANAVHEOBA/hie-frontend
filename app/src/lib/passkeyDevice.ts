import { createSignal } from 'solid-js';

// Whether THIS device holds a usable passkey for the account. WebAuthn
// has no query API (privacy), so we learn it the Ult way: any ceremony
// that completes with authenticatorAttachment === 'platform' proves a
// local key, and we remember that per-origin. The landing login writes
// the same key (shared origin), so a passkey sign-in marks it too.
// Until marked, the app routes the user toward enrolling this device —
// otherwise iOS answers challenges with the QR hand-off instead of
// Face ID whenever the only passkey lives on another machine.

const KEY = 'hie-device-passkey';

/** The address the passkeys belong to; usehie.xyz borrows them. */
const passkeyHost = () =>
  window.location.hostname === 'usehie.xyz' ? 'hie-frontend-alpha.vercel.app' : window.location.hostname;

const [flag, setFlag] = createSignal(
  typeof window !== 'undefined' && localStorage.getItem(KEY) === '1',
);

export const hasLocalPasskey = flag;

export function markLocalPasskey() {
  setFlag(true);
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Private browsing — the signal still covers this session.
  }
}

type Account = { user_id?: string; username?: string | null; email?: string | null };

/** What the passkey picker shows, so two accounts can be told apart. */
export function passkeyLabel(account: Account | undefined) {
  const tag = account?.username ? `@${account.username}` : undefined;
  const name = account?.email ?? tag;
  return name ? { name, displayName: tag ?? name } : undefined;
}

/**
 * Renames this account's passkeys already saved on the device. They were all
 * created as "Hie account". Browsers without this feature ignore it.
 */
export function labelPasskeys(account: Account): void {
  const label = passkeyLabel(account);
  if (!label || !account.user_id || typeof PublicKeyCredential === 'undefined') return;
  const api = PublicKeyCredential as unknown as {
    signalCurrentUserDetails?: (details: {
      rpId: string;
      userId: string;
      name: string;
      displayName: string;
    }) => Promise<void>;
  };
  // The passkey's user id is the 16 bytes of the account's UUID.
  const bytes = account.user_id.replaceAll('-', '').match(/../g) ?? [];
  const userId = btoa(String.fromCharCode(...bytes.map((byte) => parseInt(byte, 16))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  void api
    .signalCurrentUserDetails?.({ rpId: passkeyHost(), userId, ...label })
    .catch(() => {});
}
