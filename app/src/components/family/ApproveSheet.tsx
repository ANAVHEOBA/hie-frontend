import { For, Show, createEffect, createSignal } from 'solid-js';
import Sheet from '../Sheet';
import { OutcomeMark } from '../send/parts';
import type { Ready } from '../../lib/family';
import { PasskeyCancelled } from '../../lib/webauthn';
import '../../routes/send/bank.css';
import '../../routes/send/tag.css';
import './family.css';

// Every change to who can take my money, and every move in and out of Earn, ends here: what will happen, in one
// sentence, then one passkey tap, then how it went.

export type Approval = {
  title: string;
  /** What will be true afterwards. */
  text: string;
  rows?: { label: string; value: string }[];
  button: string;
  danger?: boolean;
  prepare: () => Promise<Ready>;
  doing: string;
  /** What is happening meanwhile. */
  doingText?: string;
  done: { title: string; text: string };
  /** One more thing to offer once it is done. */
  next?: { label: string; run: () => void };
};

/** Prepared changes are good for 10 minutes; start again a little before. */
const PREPARED_FOR_MS = 8 * 60_000;

type Step =
  | { kind: 'review' | 'asking' | 'doing' | 'done' | 'checking' }
  | { kind: 'failed'; reason: string };

export default function ApproveSheet(props: {
  approval: Approval | undefined;
  onClose: () => void;
  /** It happened, and the user has read so. */
  onDone?: () => void;
}) {
  const [step, setStep] = createSignal<Step>({ kind: 'review' });
  const [ready, setReady] = createSignal<Ready | undefined>(undefined);
  const [message, setMessage] = createSignal('');
  let readyAt = 0;
  // Goes up when a sheet opens or closes, so late answers are dropped.
  let run = 0;

  async function prepare(approval: Approval) {
    const mine = ++run;
    setReady(undefined);
    setMessage('');
    try {
      const next = await approval.prepare();
      if (mine !== run) return;
      readyAt = Date.now();
      setReady(next);
    } catch (error) {
      if (mine === run) setMessage(wordsOf(error));
    }
  }

  createEffect(
    () => props.approval,
    (approval) => {
      run += 1;
      setStep({ kind: 'review' });
      // Done while they read, so the button opens the passkey at once.
      if (approval) void prepare(approval);
    },
  );

  async function approve() {
    const approval = props.approval;
    const change = ready();
    if (!approval || step().kind !== 'review') return;
    if (!change || Date.now() - readyAt > PREPARED_FOR_MS) {
      void prepare(approval);
      return;
    }
    const mine = run;
    setMessage('');
    setStep({ kind: 'asking' });
    try {
      const done = await change.approve(() => {
        if (mine === run) setStep({ kind: 'doing' });
      });
      if (mine === run) setStep({ kind: done ? 'done' : 'checking' });
    } catch (error) {
      if (mine !== run) return;
      if (error instanceof PasskeyCancelled) {
        setStep({ kind: 'review' });
        setMessage('Cancelled. Nothing changed.');
      } else {
        setStep({ kind: 'failed', reason: wordsOf(error) });
      }
    }
  }

  function close() {
    const { kind } = step();
    if (kind === 'asking') return;
    if (kind === 'done' || kind === 'checking' || kind === 'doing') (props.onDone ?? props.onClose)();
    else props.onClose();
  }

  const asking = () => step().kind === 'asking';
  const reason = () => {
    const current = step();
    return current.kind === 'failed' ? current.reason : '';
  };

  return (
    <Sheet open={Boolean(props.approval)} onClose={() => close()}>
      <Show when={props.approval}>
        {(approval) => (
          <Show
            when={step().kind === 'review' || asking()}
            fallback={
              <div class="ob__outcome" role="status">
                <OutcomeMark
                  kind={
                    step().kind === 'done'
                      ? 'sent'
                      : step().kind === 'failed'
                        ? 'failed'
                        : 'checking'
                  }
                />
                <p class="ob__outcome-title">
                  {step().kind === 'done'
                    ? approval().done.title
                    : step().kind === 'failed'
                      ? "That didn't work"
                      : approval().doing}
                </p>
                <p class="ob__outcome-text">
                  {step().kind === 'done'
                    ? approval().done.text
                    : step().kind === 'failed'
                      ? `${reason()} Nothing changed.`
                      : step().kind === 'checking'
                        ? "The network hasn't answered yet. It will show here when it does."
                        : (approval().doingText ??
                          'Saving this on your wallet. It usually takes 5 to 10 seconds.')}
                </p>
                <Show when={step().kind !== 'doing'}>
                  <div class="ob__outcome-actions">
                    <Show when={step().kind === 'done' && approval().next}>
                      {(next) => (
                        <button class="ob__recheck" type="button" onClick={() => next().run()}>
                          {next().label}
                        </button>
                      )}
                    </Show>
                    <button class="ob__continue" type="button" onClick={() => close()}>
                      {step().kind === 'failed' ? 'OK' : 'Done'}
                    </button>
                  </div>
                </Show>
              </div>
            }
          >
            <div class="fam__approve">
              <p class="ob__review-title">{approval().title}</p>
              <p class="fam__sentence">{approval().text}</p>
              <Show when={approval().rows}>
                {(rows) => (
                  <div class="ob__cashier-card">
                    <For each={rows()}>
                      {(row) => (
                        <div class="ob__crow">
                          <span class="ob__clabel">{row.label}</span>
                          <span class="ob__cvalue">{row.value}</span>
                        </div>
                      )}
                    </For>
                  </div>
                )}
              </Show>
              <Show when={message()}>
                <p class="ob__error" role="alert">
                  {message()}
                </p>
              </Show>
              <button
                class={{
                  ob__confirm: true,
                  'ob__confirm--sheet': true,
                  'fam__danger-btn': Boolean(approval().danger),
                }}
                type="button"
                disabled={asking() || (!ready() && !message())}
                onClick={() => void approve()}
              >
                {asking()
                  ? 'Waiting for passkey…'
                  : ready()
                    ? approval().button
                    : message()
                      ? 'Try again'
                      : 'Getting ready…'}
              </button>
              <button
                class="fam__cancel"
                type="button"
                disabled={asking()}
                onClick={() => props.onClose()}
              >
                Not now
              </button>
            </div>
          </Show>
        )}
      </Show>
    </Sheet>
  );
}

const wordsOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Try again.';
