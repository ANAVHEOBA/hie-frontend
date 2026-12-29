import { Match, Switch, createEffect, createSignal } from 'solid-js';
import { me, signedIn } from '../lib/me';
import {
  pinStatus,
  refreshPinStatus,
  savePin,
  signOutEverywhere,
  verifyPin,
} from '../lib/pin';
import { hasLocalPasskey } from '../lib/passkeyDevice';
import { PasskeyCancelled, addDevicePasskey, unlockWithPasskey } from '../lib/webauthn';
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
  // Spenda's order: set the PIN, then bind this phone's Face ID.
  const [faceStep, setFaceStep] = createSignal(false);

  // Learn the PIN state as soon as a session shows up.
  createEffect(
    () => signedIn() === true,
    (live) => {
      if (live) void refreshPinStatus();
    },
  );

  const needsPin = () => signedIn() === true && pinStatus() !== undefined && !pinStatus()!.set;
  const locked = () => signedIn() === true && pinStatus()?.set === true && !unlocked();

  // Spenda is passkey-first on this screen: the moment the lock lands on
  // a device that holds one, Face ID fires by itself — the pad is the
  // fallback. One attempt per mount; a cancel or a browser that insists
  // on a tap just leaves the pad (and its Face ID key) waiting.
  let autoFaceTried = false;
  createEffect(
    () => locked() && hasLocalPasskey(),
    (ready) => {
      // Auto-fire only where the ceremony is a face/finger scan — touch
      // devices. On a laptop the browser's passkey dialog (often a
      // password prompt) barging in on every load is the opposite of
      // fewer clicks; there the PIN pad waits and the key is manual.
      const touch =
        typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
      if (ready && touch && !autoFaceTried) {
        autoFaceTried = true;
        void faceId();
      }
    },
  );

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
    if (problem) {
      setError(problem);
    } else if (me()?.has_passkey === true && !hasLocalPasskey()) {
      // PIN done — Spenda's next screen: turn on this phone's Face ID.
      setFaceStep(true);
    } else {
      pass(); // a PIN you just created and confirmed is proof enough
    }
    setBusy(false);
  }

  async function enrollFaceId() {
    if (busy()) return;
    setBusy(true);
    setError('');
    try {
      await addDevicePasskey();
      setFaceStep(false);
      pass();
    } catch (cause) {
      if (!(cause instanceof PasskeyCancelled)) {
        setError('Face ID setup did not go through — you can retry or skip.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function enterPin(pin: string) {
    if (busy()) return;
    setBusy(true);
    setError('');
    const problem = await verifyPin(pin);
    if (problem) {
      setError(problem);
    } else if (me()?.has_passkey === true && !hasLocalPasskey()) {
      // Right PIN, but this phone can't do Face ID yet — Spenda offers
      // to turn it on right here, once per tab.
      setFaceStep(true);
      setUnlocked(true);
      try {
        sessionStorage.setItem(UNLOCK_KEY, '1');
      } catch {
        /* private browsing */
      }
    } else {
      pass();
    }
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
      <Match when={faceStep()}>
        <div class="gate">
          <div class="gate__inner gate__inner--lock">
            <div class="gate__bar">
              <button class="gate__bar-btn" type="button" onClick={logout}>
                Logout
              </button>
            </div>
            <span class="gate__faceid" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
                <path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8" />
                <path d="M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8" />
                <path d="M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16" />
                <path d="M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16" />
                <path d="M9 9.5v1.2M15 9.5v1.2" stroke-width="2.2" />
                <path d="M9 15.2c.8.9 1.8 1.3 3 1.3s2.2-.4 3-1.3" />
              </svg>
            </span>
            <p class="gate__title">Enable Face ID</p>
            <p class="gate__caption">
              Use Face ID to sign in faster and approve transactions securely.
              {error() ? ` ${error()}` : ''}
            </p>
            <button
              class="gate__cta"
              type="button"
              disabled={busy()}
              onClick={() => void enrollFaceId()}
            >
              {busy() ? 'Waiting for Face ID…' : 'Enable Face ID'}
            </button>
            <button
              class="gate__skip"
              type="button"
              disabled={busy()}
              onClick={() => {
                setFaceStep(false);
                pass();
              }}
            >
              Not now
            </button>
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
              <button
                class="gate__bar-btn"
                type="button"
                onClick={() =>
                  setError('Unlock with your PIN or Face ID — or log out and sign in again.')
                }
              >
                Help
              </button>
            </div>
            <span class="gate__avatar" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="38" height="38" fill="currentColor">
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
              onFaceId={hasLocalPasskey() ? () => void faceId() : undefined}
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
