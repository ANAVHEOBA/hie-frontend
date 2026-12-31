import { Match, Switch, createEffect, createSignal, onSettled } from 'solid-js';
import { me, refreshMe, signedIn } from '../lib/me';
import {
  pinStatus,
  refreshPinStatus,
  savePin,
  signOutEverywhere,
  verifyPin,
} from '../lib/pin';
import { hasLocalPasskey } from '../lib/passkeyDevice';
import { PasskeyCancelled, addDevicePasskey, promptOpen, unlockWithPasskey } from '../lib/webauthn';
import { isUpdating } from '../lib/update';
import { splashGone } from '../lib/splash';
import { onJoinPage } from '../lib/split';
import PinPad from './send/PinPad';
import './SecurityGate.css';

// Spenda's lock screen: PIN pad plus passkey. On a laptop the passkey
// prompt opens by itself. On a phone it waits for the passkey key, since
// the system sheet a website must go through would cover every visit.
// Leaving the tab or the browser app locks it at once; a refresh does not.

// '1' while unlocked, or the time the page was unloaded.
const UNLOCK_KEY = 'hie-unlocked';
const DECLINED_KEY = 'hie-passkey-declined';
const REFRESH_WINDOW_MS = 30_000;

function alreadyUnlocked(): boolean {
  try {
    const value = sessionStorage.getItem(UNLOCK_KEY);
    if (value === null || value === '1') return value === '1';
    const [navigation] = performance.getEntriesByType('navigation');
    return (
      (navigation as PerformanceNavigationTiming | undefined)?.type === 'reload' &&
      Date.now() - Number(value) < REFRESH_WINDOW_MS
    );
  } catch {
    return true; // storage unavailable — don't brick the app
  }
}

function storeUnlocked() {
  try {
    sessionStorage.setItem(UNLOCK_KEY, '1');
  } catch {
    /* private browsing */
  }
}

const isPhone = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches;

function declined(): boolean {
  try {
    return localStorage.getItem(DECLINED_KEY) === '1';
  } catch {
    return false;
  }
}

function setDeclined(value: boolean) {
  try {
    if (value) localStorage.setItem(DECLINED_KEY, '1');
    else localStorage.removeItem(DECLINED_KEY);
  } catch {
    /* private browsing */
  }
}

// Browsers refuse a passkey prompt until the page has focus, which lands
// slightly after a tab becomes visible.
function whenFocused(): Promise<void> {
  return new Promise((resolve) => {
    if (document.hasFocus()) {
      resolve();
      return;
    }
    const timer = setTimeout(done, 600);
    function done() {
      clearTimeout(timer);
      window.removeEventListener('focus', done);
      resolve();
    }
    window.addEventListener('focus', done);
  });
}

export default function SecurityGate() {
  const [unlocked, setUnlocked] = createSignal(alreadyUnlocked());
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  // Only shown when passkey setup could not run by itself after the PIN.
  const [passkeyStep, setPasskeyStep] = createSignal(false);

  refreshMe();

  createEffect(
    () => signedIn(),
    (live) => {
      if (live === true) void refreshPinStatus();
      if (live === false && !onJoinPage()) {
        window.location.replace(import.meta.env.DEV ? 'http://localhost:3005/login' : '/login');
      }
    },
  );

  const needsPin = () => signedIn() === true && pinStatus()?.set === false;
  // Locked until proven otherwise, so the home screen never flashes while
  // the PIN status is still loading.
  const locked = () => signedIn() === true && pinStatus()?.set !== false && !unlocked();

  const [hidden, setHidden] = createSignal(typeof document !== 'undefined' && document.hidden);
  onSettled(() => {
    // Unloading also hides the page. `pagehide` comes first, so it can tell
    // the next load to check whether this was a refresh.
    let unloading = false;
    const onVisibility = () => {
      if (!unloading) setHidden(document.hidden);
    };
    const onPageHide = () => {
      unloading = true;
      if (isUpdating()) return;
      try {
        if (sessionStorage.getItem(UNLOCK_KEY) === '1') {
          sessionStorage.setItem(UNLOCK_KEY, String(Date.now()));
        }
      } catch {
        /* private browsing */
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      unloading = false;
      if (event.persisted) lock(); // came back from another site
    };
    // A refresh leaves the unload time behind; this page is live again.
    if (unlocked()) storeUnlocked();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  });

  // One automatic prompt per lock, so a cancel never loops.
  let autoTried = false;

  createEffect(
    () => hidden() && !promptOpen(),
    (left) => {
      if (left && !isUpdating()) lock();
    },
  );

  function lock() {
    autoTried = false;
    setPasskeyStep(false);
    setError('');
    setUnlocked(false);
    // Otherwise a field behind the lock keeps receiving keystrokes.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    try {
      sessionStorage.removeItem(UNLOCK_KEY);
    } catch {
      /* private browsing */
    }
  }

  createEffect(
    () => locked() && hasLocalPasskey() && !hidden(),
    (ready) => {
      if (ready && !autoTried && !isPhone()) {
        autoTried = true;
        void Promise.all([whenFocused(), splashGone()]).then(() => {
          if (!document.hidden) void unlock();
          else autoTried = false;
        });
      }
    },
  );

  function pass() {
    setError('');
    setPasskeyStep(false);
    if (document.hidden) return; // left while the check was running
    setUnlocked(true);
    storeUnlocked();
  }

  /** Runs right after a correct PIN; `busy` is already held. */
  async function setUpPasskey() {
    if (me()?.has_passkey !== true || hasLocalPasskey() || declined()) {
      pass();
      return;
    }
    try {
      await addDevicePasskey();
      pass();
    } catch (cause) {
      if (cause instanceof PasskeyCancelled) {
        setDeclined(true);
        pass(); // the PIN was right; declining a passkey must not lock them out
      } else {
        setPasskeyStep(true);
      }
    }
  }

  async function submitPin(pin: string, send: (pin: string) => Promise<string | null>) {
    if (busy()) return;
    setBusy(true);
    setError('');
    const problem = await send(pin);
    if (problem) setError(problem);
    else await setUpPasskey();
    setBusy(false);
  }

  async function retrySetup() {
    if (busy()) return;
    setBusy(true);
    setError('');
    try {
      await addDevicePasskey();
      pass();
    } catch (cause) {
      if (!(cause instanceof PasskeyCancelled)) {
        setError(cause instanceof Error ? cause.message : 'Passkey setup failed.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function unlock() {
    if (busy()) return;
    if (!hasLocalPasskey()) {
      setDeclined(false);
      setError('Enter your PIN once to set up a passkey on this device.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await unlockWithPasskey();
      refreshMe();
      pass();
    } catch (cause) {
      if (!(cause instanceof PasskeyCancelled)) {
        setError('Passkey did not go through. Use your PIN.');
      }
    } finally {
      setBusy(false);
    }
  }

  const logout = () => void signOutEverywhere();

  return (
    <Switch>
      <Match when={passkeyStep()}>
        <div class="gate">
          <div class="gate__inner">
            <div class="gate__bar">
              <button class="gate__bar-btn" type="button" onClick={logout}>
                Logout
              </button>
            </div>
            <p class="gate__title">Set up passkey</p>
            <p class="gate__caption">
              Use your passkey to sign in faster and approve transactions securely.
            </p>
            <p class="gate__error" role="status">
              {error()}
            </p>
            <button
              class="gate__cta"
              type="button"
              disabled={busy()}
              onClick={() => void retrySetup()}
            >
              {busy() ? 'Waiting for passkey…' : 'Continue'}
            </button>
            <button class="gate__skip" type="button" disabled={busy()} onClick={pass}>
              Use PIN for now
            </button>
          </div>
        </div>
      </Match>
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
              keyboard
              busy={busy()}
              error={error()}
              title="Set your payment PIN"
              caption="Protect your money first — this 6-digit PIN confirms logins and payments, on any device."
              onPin={(pin) => void submitPin(pin, (value) => savePin(value))}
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
              <button
                class="gate__bar-btn"
                type="button"
                onClick={() =>
                  setError('Use your passkey or PIN, or log out and sign in again.')
                }
              >
                <svg viewBox="85 100 200 180" width="17" height="15.3" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
                  <path d="M110 215C105 90 262 90 257 215V262H180" stroke-width="17" />
                  <path d="M104 210V236M263 210V236" stroke-width="26" />
                  <path d="M145 178Q170 170 176 146Q195 170 226 172" stroke-width="15" />
                  <path d="M157 202V204M210 202V204" stroke-width="16" />
                </svg>
                Help
              </button>
            </div>
            <span class="gate__avatar" aria-hidden="true">
              <svg viewBox="98 80 613 565" width="51" height="47" fill="currentColor">
                <circle cx="406" cy="202" r="121.5" />
                <path d="M308 367H237C160 367 110 420 98 488C150 560 225 612 308 632Z" />
                <path d="M513 367H580C645 370 698 415 711 477C640 590 520 655 370 642Z" />
              </svg>
            </span>
            <PinPad
              mode="enter"
              keyboard
              busy={busy()}
              error={error()}
              title="Welcome back"
              caption="Enter your login PIN to continue"
              onPin={(pin) => void submitPin(pin, verifyPin)}
              onPasskey={me()?.has_passkey ? () => void unlock() : undefined}
            />
            <button
              class="gate__forgot"
              type="button"
              onClick={() =>
                setError('Unlock with your passkey, or log out and sign back in.')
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
