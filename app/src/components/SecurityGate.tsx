import { Match, Switch, createEffect, createSignal } from 'solid-js';
import { me, signedIn } from '../lib/me';
import { pinStatus, refreshPinStatus, savePin } from '../lib/pin';
import { hasLocalPasskey } from '../lib/passkeyDevice';
import { PasskeyCancelled, addDevicePasskey } from '../lib/webauthn';
import PinPad from './send/PinPad';
import './SecurityGate.css';

// The Spenda/OPay sign-in gate: security setup is a wall, not a nudge.
// A signed-in session without a transaction PIN is made to create one
// before the app opens; a device without a local passkey is then walked
// into enrolling one, so every later login is a single Face ID tap.
// Only the passkey step can be deferred — the PIN cannot.

const SKIP_KEY = 'hie-passkey-step-skipped';

export default function SecurityGate() {
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal('');
  const [skipped, setSkipped] = createSignal(
    typeof window !== 'undefined' && sessionStorage.getItem(SKIP_KEY) === '1',
  );

  // Learn the PIN state as soon as a session shows up.
  createEffect(
    () => signedIn() === true,
    (live) => {
      if (live) void refreshPinStatus();
    },
  );

  const needsPin = () => signedIn() === true && pinStatus() !== undefined && !pinStatus()!.set;
  // The passkey step only applies to accounts that already have one
  // (created at signup) but not on this device; brand-new accounts get
  // theirs during registration proper.
  const needsPasskey = () =>
    signedIn() === true &&
    pinStatus()?.set === true &&
    me()?.has_passkey === true &&
    !hasLocalPasskey() &&
    !skipped();

  async function createPin(pin: string) {
    if (saving()) return;
    setSaving(true);
    setError('');
    const problem = await savePin(pin);
    if (problem) setError(problem);
    setSaving(false);
  }

  async function enroll() {
    if (saving()) return;
    setSaving(true);
    setError('');
    try {
      await addDevicePasskey();
    } catch (cause) {
      setError(
        cause instanceof PasskeyCancelled
          ? 'Cancelled — Face ID makes sign-in one tap.'
          : 'Could not set up Face ID on this device — you can retry or skip.',
      );
    } finally {
      setSaving(false);
    }
  }

  function skip() {
    setSkipped(true);
    try {
      sessionStorage.setItem(SKIP_KEY, '1');
    } catch {
      /* private browsing */
    }
  }

  return (
    <Switch>
      <Match when={needsPin()}>
        <div class="gate">
          <div class="gate__inner">
            <span class="gate__brand">Hie</span>
            <PinPad
              mode="setup"
              busy={saving()}
              error={error()}
              title="Set your payment PIN"
              caption="Protect your money first — this 6-digit PIN confirms every payment, on any device."
              onPin={(pin) => void createPin(pin)}
            />
          </div>
        </div>
      </Match>
      <Match when={needsPasskey()}>
        <div class="gate">
          <div class="gate__inner gate__inner--center">
            <span class="gate__brand">Hie</span>
            <span class="gate__face">☻</span>
            <p class="gate__title">Log in with Face ID</p>
            <p class="gate__caption">
              Create a passkey on this phone — from then on, signing in and paying is one scan.
              {error() ? ` ${error()}` : ''}
            </p>
            <button class="gate__cta" type="button" disabled={saving()} onClick={() => void enroll()}>
              {saving() ? 'Waiting for Face ID…' : 'Turn on Face ID'}
            </button>
            <button class="gate__skip" type="button" disabled={saving()} onClick={skip}>
              Not now
            </button>
          </div>
        </div>
      </Match>
    </Switch>
  );
}
