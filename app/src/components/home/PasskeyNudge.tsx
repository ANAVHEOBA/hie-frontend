import { Show, createSignal } from 'solid-js';
import { me, signedIn } from '../../lib/me';
import { hasLocalPasskey } from '../../lib/passkeyDevice';
import { PasskeyCancelled, addDevicePasskey } from '../../lib/webauthn';
import './SetupNudge.css';

// Ult's new-device step, surfaced on home: the account has a passkey but
// not on THIS device (signed in via Google, key created elsewhere), so
// login and payments would fall back to the QR hand-off. One tap enrolls
// a local passkey and Face ID takes over everywhere.

const DISMISSED_KEY = 'hie-passkey-nudge-dismissed';

export default function PasskeyNudge() {
  const [dismissed, setDismissed] = createSignal(
    typeof window !== 'undefined' && localStorage.getItem(DISMISSED_KEY) === '1',
  );
  const [busy, setBusy] = createSignal(false);
  const [note, setNote] = createSignal('');

  const show = () =>
    signedIn() === true && me()?.has_passkey === true && !hasLocalPasskey() && !dismissed();

  async function enroll() {
    if (busy()) return;
    setBusy(true);
    setNote('');
    try {
      await addDevicePasskey();
      // hasLocalPasskey flips inside the ceremony; the nudge disappears.
    } catch (error) {
      setNote(
        error instanceof PasskeyCancelled
          ? 'Cancelled — you can set it up any time.'
          : 'Could not set up this device — try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    setDismissed(true);
    localStorage.setItem(DISMISSED_KEY, '1');
  }

  return (
    <Show when={show()}>
      <section class="nudge nudge--passkey" aria-label="Passkey setup">
        <span class="nudge__text">
          <strong>Use Face ID on this phone</strong>
          <br />
          {note() || 'Your passkey lives on another device — add one here to sign in and pay with a scan.'}
        </span>
        <button class="nudge__btn" type="button" disabled={busy()} onClick={() => void enroll()}>
          {busy() ? 'Waiting…' : 'Add'}
        </button>
        <button class="nudge__dismiss" type="button" onClick={dismiss} aria-label="Dismiss">
          ✕
        </button>
      </section>
    </Show>
  );
}
