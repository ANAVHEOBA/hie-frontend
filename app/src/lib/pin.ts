import { createSignal } from 'solid-js';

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
