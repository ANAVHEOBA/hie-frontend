import { For, Show, createEffect, createSignal, onCleanup, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { useNavigate, useParams } from '@solidjs/router';
import Avatar from '../../../components/Avatar';
import Sheet from '../../../components/Sheet';
import AmountPad, { cleanAmount, pressKey } from '../../../components/send/AmountPad';
import { OutcomeMark } from '../../../components/send/parts';
import {
  family,
  inNaira,
  loadRate,
  moreWhen,
  period,
  prepareTake,
  refreshFamily,
  tagOf,
  usd,
  watchFamily,
} from '../../../lib/family';
import { refreshActivity } from '../../../lib/activity';
import { refreshBalance } from '../../../lib/balance';
import { withBase } from '../../../lib/base';
import {
  TransferApiError,
  followTransfer,
  sendTransfer,
  type PreparedTransfer,
} from '../../../lib/transfers';
import { PasskeyCancelled, signChallenge } from '../../../lib/webauthn';
import '../../send/bank.css';
import '../../send/tag.css';
import '../../../components/family/family.css';

// Taking money someone shared: amount -> passkey -> it is in my wallet. No
// review in between: it can only come to me, and the button says how much.

const CHIPS = [5, 10, 20, 50];
const MIN_USDC = 0.01;
/** Prepared payments are good for 10 minutes; start again a little before. */
const PREPARED_FOR_MS = 8 * 60_000;
/** Long enough that typing "25" doesn't prepare $2 first. */
const TYPING_MS = 500;

type Outcome =
  | { kind: 'taking' | 'sent' | 'checking'; amount: number }
  | { kind: 'failed'; reason: string };

export default function TakeMoney() {
  const params = useParams();
  const navigate = useNavigate();
  const [amount, setAmount] = createSignal('');
  const [touch, setTouch] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal('');
  const [outcome, setOutcome] = createSignal<Outcome | undefined>(undefined);

  let left = false;
  onCleanup(() => {
    left = true;
  });
  onSettled(() => {
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    loadRate();
    return watchFamily();
  });

  const link = () => family()?.receiving.find((item) => item.id === params.id);
  const most = () => Math.floor(Number(link()?.available_usdc ?? 0) * 100 + 1e-6) / 100;
  const known = () => link()?.available_usdc != null;
  const usdc = () => Number(amount()) || 0;
  const over = () => known() && !outcome() && usdc() > most() + 1e-9;
  const canTake = () =>
    link()?.state === 'active' && usdc() >= MIN_USDC && !over() && !busy();
  const buttonText = () => (busy() ? 'Wait…' : usdc() > 0 ? `Take ${usd(usdc())}` : 'Take');

  /* ---- getting it ready while they type, so the passkey opens at once ---- */

  let ready: { amount: string; at: number; payment: Promise<PreparedTransfer> } | undefined;

  function prepare(): Promise<PreparedTransfer> {
    const text = usdc().toFixed(2);
    if (ready?.amount !== text || Date.now() - ready.at > PREPARED_FOR_MS) {
      const mine = { amount: text, at: Date.now(), payment: prepareTake(params.id ?? '', text, '') };
      ready = mine;
      // Shown when they tap Take; until then a failure just means "try again".
      mine.payment.catch(() => {
        if (ready === mine) ready = undefined;
      });
    }
    return ready!.payment;
  }

  createEffect(
    () => (canTake() ? amount() : ''),
    (typed) => {
      setMessage('');
      if (!typed) return;
      const timer = setTimeout(() => void prepare().catch(() => {}), TYPING_MS);
      return () => clearTimeout(timer);
    },
  );

  createEffect(
    () => over(),
    (tooMuch) => {
      if (tooMuch) navigator.vibrate?.([40, 50, 40]);
    },
  );

  async function take() {
    if (!canTake()) return;
    const taking = usdc();
    setBusy(true);
    setMessage('');
    try {
      const payment = await prepare();
      const credential = await signChallenge(payment.publicKey);
      ready = undefined;
      setOutcome({ kind: 'taking', amount: taking });
      let transfer: Awaited<ReturnType<typeof followTransfer>> = await sendTransfer(
        payment.transfer,
        credential,
      );
      if (transfer.state !== 'sent') {
        setOutcome({ kind: 'checking', amount: taking });
        transfer = await followTransfer(transfer.id, () => left);
      }
      if (!transfer) return;
      setOutcome(
        transfer.state === 'sent'
          ? { kind: 'sent', amount: taking }
          : { kind: 'failed', reason: 'The network did not take this payment.' },
      );
    } catch (error) {
      if (error instanceof PasskeyCancelled) {
        setMessage('Cancelled. Nothing was taken.');
      } else if (outcome() && error instanceof TransferApiError) {
        setOutcome({ kind: 'failed', reason: error.message });
      } else {
        setOutcome(undefined);
        setMessage(error instanceof Error ? error.message : 'Something went wrong. Try again.');
      }
    } finally {
      setBusy(false);
      void refreshFamily();
      void refreshBalance();
      void refreshActivity();
    }
  }

  const note = () => {
    const from = link();
    if (!from) return '';
    if (from.state === 'paused') return `${tagOf(from)} paused this for now.`;
    if (!known()) return `Up to ${usd(from.limit_usdc)} ${period(from.period_days).every}`;
    const more = moreWhen(from);
    return `You can take ${usd(most())} now${more ? `. More ${more}` : ''}`;
  };

  function closeOutcome() {
    const result = outcome();
    if (!result) return;
    setOutcome(undefined);
    if (result.kind !== 'failed') navigate(withBase('/'));
  }

  return (
    <main class={{ ob: true, tg: true, fam: true, 'tg--pad': touch() }}>
      <Title>Take money · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <a class="ob__back" href={withBase('/')} aria-label="Back">
            ‹
          </a>
          <h1 class="ob__bar-title">Take money</h1>
        </header>

        <Show
          when={link()}
          fallback={
            <p class="fam__foot">
              {family() ? 'You can no longer take money from this wallet.' : 'Loading…'}
            </p>
          }
        >
          {(from) => (
            <>
              <div class="ob__payee">
                <Avatar name={from().tag ?? 'H'} seed={from().tag ?? ''} size={56} />
                <span class="ob__payee-names">
                  <p class="ob__payee-name">From {tagOf(from())}</p>
                  <p class="ob__payee-bank">To your Hie wallet</p>
                </span>
              </div>

              <div class={{ 'ob__amount-card': true, 'tg__amount-card': true, fam__no: over() }}>
                <span class="tg__free">No Transaction Fees</span>
                <p class="ob__amount-label">Amount</p>
                <div class={{ 'ob__amount-input-wrap': true, 'tg__amount--on': touch() }}>
                  <span class="ob__amount-prefix">$</span>
                  <input
                    class="ob__amount-input"
                    aria-label="Amount in dollars"
                    inputmode={touch() ? 'none' : 'decimal'}
                    placeholder="0"
                    value={amount()}
                    onInput={(event) => {
                      const next = cleanAmount(event.currentTarget.value);
                      event.currentTarget.value = next;
                      setAmount(next);
                    }}
                  />
                </div>
                <p class="tg__naira">{inNaira(usdc())}</p>
                <div class="ob__chips tg__chips">
                  <For each={CHIPS}>
                    {(chip) => (
                      <button
                        class="ob__chip fam__cap"
                        type="button"
                        disabled={chip > most()}
                        onClick={() => setAmount(String(chip))}
                      >
                        ${chip}
                      </button>
                    )}
                  </For>
                  <button
                    class="ob__chip fam__cap"
                    type="button"
                    disabled={most() < MIN_USDC}
                    onClick={() => setAmount(most().toFixed(2))}
                  >
                    All
                  </button>
                </div>
              </div>

              <p class={{ fam__allow: true, 'fam__allow--over': over() }} role="status">
                {over() ? `That's too much. ${note()}` : note()}
              </p>
              <Show when={message()}>
                <p class="ob__error" role="alert">
                  {message()}
                </p>
              </Show>

              <Show
                when={touch()}
                fallback={
                  <button
                    class="ob__confirm"
                    type="button"
                    disabled={!canTake()}
                    onClick={() => void take()}
                  >
                    {buttonText()}
                  </button>
                }
              >
                <AmountPad
                  label={buttonText()}
                  disabled={!canTake()}
                  onKey={(key) => setAmount(pressKey(amount(), key))}
                  onConfirm={() => void take()}
                />
              </Show>
            </>
          )}
        </Show>
      </div>

      <Sheet open={Boolean(outcome())} onClose={() => closeOutcome()}>
        <Show when={outcome()}>
          {(result) => (
            <div class="ob__outcome" role="status">
              <OutcomeMark
                kind={
                  result().kind === 'sent'
                    ? 'sent'
                    : result().kind === 'failed'
                      ? 'failed'
                      : 'checking'
                }
              />
              <p class="ob__outcome-title">{titleOf(result())}</p>
              <p class="ob__outcome-text">{textOf(result())}</p>
              <div class="ob__outcome-actions">
                <Show when={result().kind === 'sent'}>
                  <button
                    class="ob__recheck"
                    type="button"
                    onClick={() => navigate(withBase('/send/bank'))}
                  >
                    Send to bank
                  </button>
                </Show>
                <button class="ob__continue" type="button" onClick={() => closeOutcome()}>
                  {result().kind === 'failed' ? 'OK' : 'Done'}
                </button>
              </div>
            </div>
          )}
        </Show>
      </Sheet>
    </main>
  );
}

function titleOf(result: Outcome): string {
  if (result.kind === 'failed') return "That didn't work";
  if (result.kind === 'sent') return `${usd(result.amount)} is yours`;
  return `Taking ${usd(result.amount)}`;
}

function textOf(result: Outcome): string {
  if (result.kind === 'failed') return `${result.reason} No money moved.`;
  if (result.kind === 'sent') return 'It is in your Hie wallet, ready to use.';
  if (result.kind === 'checking') {
    return "The network hasn't answered yet. Don't take it again. This updates by itself.";
  }
  return 'It usually takes 5 to 10 seconds. You can leave this page.';
}
