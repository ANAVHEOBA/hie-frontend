import { createSignal } from 'solid-js';
import { ACCOUNT_CACHES } from './me';

// Spenda's transaction PIN, client side: status cache + set/change.
// The PIN itself never touches storage — it rides one request and dies.

export type PinStatus = { set: boolean; locked: boolean };

export const [pinStatus, setPinStatus] = createSignal<PinStatus | undefined>(undefined);

export async function refreshPinStatus(): Promise<void> {
  try {
    const response = await fetch('/auth/pin');
    if (response.ok) setPinStatus((await response.json()) as PinStatus);
  } catch {
    // Offline — leave whatever we knew.
  }
}

const SET_ERRORS: Record<string, string> = {
  pin_must_be_6_digits: 'Your PIN is 6 digits.',
  pin_too_guessable: "That PIN is too easy to guess — avoid 111111 or 123456.",
  current_pin_required: 'Enter your current PIN first.',
  incorrect_pin: 'Incorrect PIN. Try again.',
  pin_locked: 'Too many wrong PINs — locked for 15 minutes.',
};

/** Create or change the PIN. Returns null on success, else a message. */
export async function savePin(pin: string, currentPin?: string): Promise<string | null> {
  try {
    const response = await fetch('/auth/pin', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pin, current_pin: currentPin ?? null }),
    });
    if (response.ok) {
      setPinStatus((await response.json()) as PinStatus);
      return null;
    }
    const data = (await response.json().catch(() => undefined)) as
      | { error?: string; message?: string }
      | undefined;
    if (data?.error === 'pin_invalid_input' && data.message) {
      return SET_ERRORS[data.message] ?? 'Check the PIN and try again.';
    }
    return (data?.error && SET_ERRORS[data.error]) || 'Could not save the PIN. Try again.';
  } catch {
    return 'Network error. Check your connection and try again.';
  }
}

/**
 * The lock screen's check. Returns null when the PIN is right, else the
 * message to show under the dots ("Incorrect PIN. Try again — N left").
 */
export async function verifyPin(pin: string): Promise<string | null> {
  try {
    const response = await fetch('/auth/pin/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    if (response.ok) return null;
    const data = (await response.json().catch(() => undefined)) as
      | { error?: string; message?: string }
      | undefined;
    if (data?.error === 'incorrect_pin') {
      const left = Number(data.message);
      return Number.isFinite(left) && left > 0
        ? `Incorrect PIN. Try again — ${left} attempts left.`
        : 'Incorrect PIN. Try again.';
    }
    if (data?.error === 'pin_locked') return SET_ERRORS.pin_locked;
    if (data?.error === 'pin_not_set') return 'No PIN on this account yet.';
    return 'Could not check the PIN. Try again.';
  } catch {
    return 'Network error. Check your connection and try again.';
  }
}

/**
 * Logout: the server deletes the session rows (the token is dead, not
 * just forgotten) and clears the cookies; we drop the local unlock flag
 * and land back on the login page. The device-passkey marker stays —
 * the passkey still lives in this phone's keychain.
 */
export async function signOutEverywhere(): Promise<void> {
  try {
    await fetch('/auth/sign-out', { method: 'POST' });
  } catch {
    /* even offline, fall through to the login page */
  }
  try {
    sessionStorage.removeItem('hie-unlocked');
    for (const key of ['hie-me', ...ACCOUNT_CACHES]) {
      localStorage.removeItem(key);
    }
  } catch {
    /* private browsing */
  }
  window.location.assign(import.meta.env.DEV ? 'http://localhost:3005/login' : '/login');
}
