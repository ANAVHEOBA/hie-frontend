import { For, Show, createSignal } from 'solid-js';
import './pin.css';

// Spenda's PIN pad core: CreatePinScreen -> ConfirmPinScreen for setup
// ("PIN doesn't match. Try again."), "Enter PIN to confirm" for payment.
// Six dots, 3x4 keypad, auto-submit on the sixth digit. Used inside the
// cashier's sheet and full-screen by the security gate.

export default function PinPad(props: {
  mode: 'setup' | 'enter';
  busy?: boolean;
  /** External error (wrong PIN from the server); shown under the dots. */
  error?: string;
  /** Overrides the default titles (the gate words setup differently). */
  title?: string;
  caption?: string;
  /** Fires with the complete 6-digit PIN (setup: after both passes match). */
  onPin: (pin: string) => void;
  /** When given, the bottom-left key becomes the Face ID glyph (Spenda's
      keypad). */
  onFaceId?: () => void;
}) {
  const [digits, setDigits] = createSignal('');
  const [firstPass, setFirstPass] = createSignal('');
  const [localError, setLocalError] = createSignal('');

  const confirming = () => props.mode === 'setup' && firstPass() !== '';
  const title = () =>
    confirming()
      ? 'Confirm your PIN'
      : (props.title ??
        (props.mode === 'enter' ? 'Enter PIN to confirm' : 'Create your PIN'));
  const caption = () =>
    confirming()
      ? 'Type the same 6 digits again.'
      : (props.caption ??
        (props.mode === 'enter'
          ? 'Your 6-digit payment PIN works on any device.'
          : 'You will use this 6-digit PIN to confirm payments.'));

  function press(digit: string) {
    if (props.busy) return;
    setLocalError('');
    const next = (digits() + digit).slice(0, 6);
    setDigits(next);
    if (next.length < 6) return;
    if (props.mode === 'enter') {
      setDigits('');
      props.onPin(next);
      return;
    }
    if (!confirming()) {
      setFirstPass(next);
      setDigits('');
      return;
    }
    if (next === firstPass()) {
      setDigits('');
      setFirstPass('');
      props.onPin(next);
    } else {
      setDigits('');
      setFirstPass('');
      setLocalError("PIN doesn't match. Try again.");
    }
  }

  function erase() {
    setLocalError('');
    setDigits(digits().slice(0, -1));
  }

  return (
    <div class="pinpad">
      <p class="pinpad__title">{title()}</p>
      <p class="pinpad__caption">{caption()}</p>
      <div class="pinpad__dots" role="status" aria-label={`${digits().length} of 6 digits`}>
        <For each={[0, 1, 2, 3, 4, 5]}>
          {(slot) => (
            <span class={{ pinpad__dot: true, 'pinpad__dot--on': digits().length > slot }} />
          )}
        </For>
      </div>
      <Show when={localError() || props.error}>
        <p class="pinpad__error">{localError() || props.error}</p>
      </Show>
      <Show when={props.busy}>
        <p class="pinpad__busy">Confirming…</p>
      </Show>
      <div class="pinpad__keys">
        <For each={['1', '2', '3', '4', '5', '6', '7', '8', '9']}>
          {(key) => (
            <button
              class="pinpad__key"
              type="button"
              disabled={props.busy}
              onClick={() => press(key)}
            >
              {key}
            </button>
          )}
        </For>
        <Show
          when={props.onFaceId}
          fallback={<span />}
        >
          <button
            class="pinpad__key pinpad__key--face"
            type="button"
            disabled={props.busy}
            onClick={() => props.onFaceId?.()}
            aria-label="Use Face ID"
          >
            {/* iOS scan-face glyph: corner brackets, eyes, smile. */}
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8" />
              <path d="M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8" />
              <path d="M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16" />
              <path d="M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16" />
              <path d="M9 9.5v1.2M15 9.5v1.2" stroke-width="2.2" />
              <path d="M9 15.2c.8.9 1.8 1.3 3 1.3s2.2-.4 3-1.3" />
            </svg>
          </button>
        </Show>
        <button class="pinpad__key" type="button" disabled={props.busy} onClick={() => press('0')}>
          0
        </button>
        <button
          class="pinpad__key pinpad__key--erase"
          type="button"
          disabled={props.busy}
          onClick={erase}
          aria-label="Delete"
        >
          {/* Outlined backspace, as on Spenda's pad. */}
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
            <path d="M8.4 5h10.1A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5H8.4a1.5 1.5 0 0 1-1.15-.54L3 12l4.25-6.46A1.5 1.5 0 0 1 8.4 5Z" />
            <path d="m11.2 9.5 5 5m0-5-5 5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
