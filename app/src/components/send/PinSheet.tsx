import { For, Show, createSignal } from 'solid-js';
import Sheet from '../Sheet';
import './pin.css';

// Spenda's PIN surfaces, one component: CreatePinScreen -> ConfirmPinScreen
// for setup ("PIN doesn't match. Try again."), and the payment sheet
// ("Enter PIN to confirm", "Incorrect PIN. Try again."). Six dots, a
// 3x4 keypad, auto-submit on the sixth digit.

export default function PinSheet(props: {
  open: boolean;
  mode: 'setup' | 'enter';
  busy?: boolean;
  /** External error (wrong PIN from the server); shown under the dots. */
  error?: string;
  onClose: () => void;
  /** Fires with the complete 6-digit PIN (setup: after both passes match). */
  onPin: (pin: string) => void;
}) {
  const [digits, setDigits] = createSignal('');
  const [firstPass, setFirstPass] = createSignal('');
  const [localError, setLocalError] = createSignal('');

  const confirming = () => props.mode === 'setup' && firstPass() !== '';
  const title = () =>
    props.mode === 'enter'
      ? 'Enter PIN to confirm'
      : confirming()
        ? 'Confirm your PIN'
        : 'Create your PIN';
  const caption = () =>
    props.mode === 'enter'
      ? 'Your 6-digit payment PIN works on any device.'
      : confirming()
        ? 'Type the same 6 digits again.'
        : 'You will use this 6-digit PIN to confirm payments.';

  function reset() {
    setDigits('');
    setFirstPass('');
    setLocalError('');
  }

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
      reset();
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
    <Sheet
      open={props.open}
      onClose={() => {
        reset();
        props.onClose();
      }}
    >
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
          <span />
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
            ⌫
          </button>
        </div>
      </div>
    </Sheet>
  );
}
