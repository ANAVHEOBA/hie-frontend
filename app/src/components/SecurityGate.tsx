import { Match, Switch, createEffect, createSignal } from 'solid-js';
import { me, signedIn } from '../lib/me';
import {
  pinStatus,
  refreshPinStatus,
  savePin,
  signOutEverywhere,
  verifyPin,
} from '../lib/pin';
import { PasskeyCancelled, unlockWithPasskey } from '../lib/webauthn';
import PinPad from './send/PinPad';
import './SecurityGate.css';

// Spenda's lock screen, copied shape for shape: "Welcome back — enter
// your PIN to continue", six dots, a keypad whose bottom-left key is the
// Face ID glyph, "Forgot PIN?" underneath, and Logout in the top-left
// that kills the token server-side. A session with no PIN yet gets the
// create -> confirm wall first. Nothing behind the gate is reachable.

const UNLOCK_KEY = 'hie-unlocked';

function alreadyUnlocked(): boolean {
  try {
    return sessionStorage.getItem(UNLOCK_KEY) === '1';
  } catch {
    return true; // storage unavailable — don't brick the app
  }
}

export default function SecurityGate() {
  const [unlocked, setUnlocked] = createSignal(alreadyUnlocked());
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');

  // Learn the PIN state as soon as a session shows up.
  createEffect(
    () => signedIn() === true,
    (live) => {
      if (live) void refreshPinStatus();
    },
  );

  const needsPin = () => signedIn() === true && pinStatus() !== undefined && !pinStatus()!.set;
  const locked = () => signedIn() === true && pinStatus()?.set === true && !unlocked();

  function pass() {
    setError('');
    setUnlocked(true);
    try {
      sessionStorage.setItem(UNLOCK_KEY, '1');
    } catch {
      /* private browsing */
    }
  }

  async function createPin(pin: string) {
    if (busy()) return;
    setBusy(true);
    setError('');
    const problem = await savePin(pin);
    if (problem) setError(problem);
    else pass(); // a PIN you just created and confirmed is proof enough
    setBusy(false);
  }

  async function enterPin(pin: string) {
    if (busy()) return;
    setBusy(true);
    setError('');
    const problem = await verifyPin(pin);
    if (problem) setError(problem);
    else pass();
    setBusy(false);
  }

  async function faceId() {
    if (busy()) return;
    setBusy(true);
    setError('');
    try {
      await unlockWithPasskey();
      pass();
    } catch (cause) {
      if (!(cause instanceof PasskeyCancelled)) {
        setError('Face ID did not go through — use your PIN.');
      }
    } finally {
      setBusy(false);
    }
  }

  const logout = () => void signOutEverywhere();

  return (
    <Switch>
      <Match when={needsPin()}>
        <div class="gate">
          <div class="gate__inner">
            <div class="gate__bar">
              <button class="gate__bar-btn" type="button" onClick={logout}>
                Logout
              </button>
            </div>
            <span class="gate__brand">Hie</span>
            <PinPad
              mode="setup"
              busy={busy()}
              error={error()}
              title="Set your payment PIN"
              caption="Protect your money first — this 6-digit PIN confirms logins and payments, on any device."
              onPin={(pin) => void createPin(pin)}
            />
          </div>
        </div>
      </Match>
      <Match when={locked()}>
        <div class="gate">
          <div class="gate__inner gate__inner--lock">
            <div class="gate__bar">
              <button class="gate__bar-btn" type="button" onClick={logout}>
                Logout
              </button>
            </div>
            <span class="gate__avatar" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor">
                <circle cx="12" cy="7" r="3.4" />
                <path d="M4.6 19.4a7.4 7.4 0 0 1 14.8 0Z" />
              </svg>
            </span>
            <PinPad
              mode="enter"
              busy={busy()}
              error={error()}
              title="Welcome back"
              caption="Enter your PIN to continue"
              onPin={(pin) => void enterPin(pin)}
              onFaceId={me()?.has_passkey ? () => void faceId() : undefined}
            />
            <button
              class="gate__forgot"
              type="button"
              onClick={() =>
                setError('Unlock with Face ID, or log out and sign back in with your passkey.')
              }
            >
              Forgot PIN?
            </button>
          </div>
        </div>
      </Match>
    </Switch>
  );
}
