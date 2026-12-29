import { For, Show, createSignal, onSettled } from 'solid-js';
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
  /** When given, the bottom-left key becomes the passkey key (Spenda's
      biometric slot). */
  onPasskey?: () => void;
  /** Accept a physical keyboard. Lock screen only: a payment pad open
      behind the lock must never receive the login PIN. */
  keyboard?: boolean;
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

  onSettled(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!props.keyboard || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (/^[0-9]$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace' && !props.busy) erase();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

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
          when={props.onPasskey}
          fallback={<span />}
        >
          <button
            class="pinpad__key pinpad__key--face"
            type="button"
            disabled={props.busy}
            onClick={() => props.onPasskey?.()}
            aria-label="Use passkey"
          >
            <svg viewBox="30 31 81 81" width="27" height="27" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M35 53V36H53M88 36H106V53M106 89V107H88M53 107H35V89" />
              <path d="M53 58V63M89 58V63M71 58V71H75M55 83C64 92 78 92 87 83" />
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
          <svg viewBox="745 37 91 68" width="30" height="22.5" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" aria-hidden="true">
            <path d="M770 41H831V101H770L750 71Z" />
            <path d="M782 56L812 86M812 56L782 86" />
          </svg>
        </button>
      </div>
    </div>
  );
}
