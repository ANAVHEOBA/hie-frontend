import { Match, Switch, createEffect, createSignal } from 'solid-js';
import Sheet from '../Sheet';
import PinPad from '../send/PinPad';
import { savePin, verifyPin } from '../../lib/pin';

// Changing the PIN: the old one, then the new one twice.

export default function ChangePin(props: { open: boolean; onClose: () => void }) {
  const [current, setCurrent] = createSignal('');
  const [done, setDone] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');

  createEffect(
    () => props.open,
    () => {
      // Never kept longer than the sheet is open.
      setCurrent('');
      setDone(false);
      setError('');
    },
  );

  async function run(work: () => Promise<string | null>, next: () => void) {
    if (busy()) return;
    setBusy(true);
    setError('');
    const problem = await work();
    setBusy(false);
    if (problem) setError(problem);
    else next();
  }

  return (
    <Sheet open={props.open} onClose={() => props.onClose()}>
      <Switch>
        <Match when={done()}>
          <div class="me__pin-done" role="status">
            <p class="ob__outcome-title">PIN changed</p>
            <p class="ob__outcome-text">Use the new one from now on, on every device.</p>
            <button class="txd__done" type="button" onClick={() => props.onClose()}>
              Done
            </button>
          </div>
        </Match>
        <Match when={current()}>
          <PinPad
            mode="setup"
            busy={busy()}
            error={error()}
            title="Choose a new PIN"
            caption="Six digits that are hard to guess."
            onPin={(pin) => void run(() => savePin(pin, current()), () => setDone(true))}
          />
        </Match>
        <Match when={true}>
          <PinPad
            mode="enter"
            busy={busy()}
            error={error()}
            title="Your PIN now"
            caption="Enter it once before choosing a new one."
            onPin={(pin) => void run(() => verifyPin(pin), () => setCurrent(pin))}
          />
        </Match>
      </Switch>
    </Sheet>
  );
}
