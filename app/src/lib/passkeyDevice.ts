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
