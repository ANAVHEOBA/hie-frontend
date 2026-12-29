import { createEffect, createSignal, Match, onCleanup, Show, Switch } from 'solid-js';
import Sheet from '../Sheet';
import { kyc, setKycSheetOpen } from '../../lib/kyc';
import { refreshBalance } from '../../lib/balance';
import { refreshActivity } from '../../lib/activity';
import {
  createOnramp,
  forgetOrder,
  getOnramp,
  type OnrampOrder,
  quoteOnramp,
  refreshOnramp,
  rememberOrder,
  storedOrder,
} from '../../lib/onramp';
import './bank-transfer.css';

// Naira bank-transfer deposit — Spenda's deposit flow, variable for
// variable (see scratchpad spenda-deposit-reference.md):
//   amount -> Deposit Instruction consent sheet (checkbox + "Generate
//   Account") -> generated account panel (DepositDetailRow stack, copy
//   toast "Account Number Copied" 1100ms) -> lifecycle ("I have Paid",
//   processing, "Deposit Received" / "Start again").
// Mechanic differences forced by our rail (Linq): the account is
// per-order with a locked rate and an expiry, so the amount comes first.

type Step = 'amount' | 'confirm' | 'account';

const POLL_MS = 8000;

function formatNgn(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return '—';
  return `₦${amount.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
}

export default function BankTransferSheet(props: { open: boolean; onClose: () => void }) {
  const [step, setStep] = createSignal<Step>('amount');
  const [ngnInput, setNgnInput] = createSignal('');
  const [usdc, setUsdc] = createSignal(0);
  // The USDC amount locked in when the user leaves the amount step. The live
  // quote signal above resets to 0 off the amount step, so the order must be
  // created from this captured value, never from usdc().
  const [orderUsdc, setOrderUsdc] = createSignal(0);
  // The exact naira amount the order is created with — what the user transfers.
  const [orderNgn, setOrderNgn] = createSignal(0);
  const [rate, setRate] = createSignal(0);
  const [agreed, setAgreed] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal('');
  const [order, setOrder] = createSignal<OnrampOrder | undefined>();
  const [toast, setToast] = createSignal('');
  const [now, setNow] = createSignal(Date.now());
  const [idemKey, setIdemKey] = createSignal('');

  // Resume an in-flight order when the sheet opens; otherwise start clean.
  createEffect(
    () => props.open,
    (open) => {
      if (!open) return;
      setMessage('');
      setToast('');
      const stored = storedOrder();
      if (stored && !order()) {
        void getOnramp(stored)
          .then((loaded) => {
            if (loaded.state === 'initiated' || loaded.state === 'processing') {
              setOrder(loaded);
              setStep('account');
            } else {
              forgetOrder();
            }
          })
          .catch(() => forgetOrder());
      }
    },
  );

  // Live quote while typing (buy-side rate). quoteSeq drops out-of-order
  // responses: a slow quote for an old amount must not repaint the line or
  // re-enable Continue after the input has changed.
  let quoteSeq = 0;
  createEffect(
    () => (props.open && step() === 'amount' ? ngnInput() : ''),
    (raw) => {
      const amount = Number(raw);
      const seq = ++quoteSeq;
      if (!(amount > 0)) {
        setUsdc(0);
        return;
      }
      void quoteOnramp(amount)
        .then((quote) => {
          if (seq !== quoteSeq) return; // stale response
          setRate(quote.rate);
          setUsdc(quote.amount_stablecoin);
        })
        .catch(() => {});
    },
  );

  // One clock: countdown + status polling while a live order shows.
  if (typeof window !== 'undefined') {
    let lastPoll = 0;
    const tick = setInterval(() => {
      setNow(Date.now());
      const current = order();
      if (!props.open || !current) return;
      if (current.state !== 'initiated' && current.state !== 'processing') return;
      if (Date.now() - lastPoll < POLL_MS) return;
      lastPoll = Date.now();
      void getOnramp(current.id).then(setOrder).catch(() => {});
    }, 1000);
    onCleanup(() => clearInterval(tick));
  }

  const expiresIn = () => {
    const at = order()?.expires_at_unix;
    if (!at) return '';
    const left = Math.max(0, at * 1000 - now());
    const m = Math.floor(left / 60000);
    const s = Math.floor((left % 60000) / 1000);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const lifecycle = () => {
    const current = order();
    if (!current) return 'none';
    if (current.state === 'initiated') {
      const at = current.expires_at_unix;
      if (at && at * 1000 < now()) return 'expired';
    }
    return current.state;
  };

  function close() {
    props.onClose();
  }

  function copy(value: string, note: string) {
    void navigator.clipboard?.writeText(value);
    setToast(note);
    setTimeout(() => setToast(''), 1100); // Spenda: toast.success duration 1100
  }

  function toConfirm() {
    const amount = Number(ngnInput());
    if (!(amount > 0)) {
      setUsdc(0); // resync: never show a quote/enabled button for an invalid amount
      setMessage('Enter an amount above zero.');
      return;
    }
    if (usdc() > 1000) {
      setMessage('The maximum is $1,000 per deposit.');
      return;
    }
    if (kyc() && !kyc()?.verified) {
      // OPay-style before-checker: the server gates this anyway.
      close();
      setKycSheetOpen(true);
      return;
    }
    setMessage('');
    setAgreed(false);
    setOrderUsdc(usdc());
    setOrderNgn(amount);
    setIdemKey(crypto.randomUUID());
    setStep('confirm');
  }

  async function generateAccount() {
    if (busy() || !agreed()) return;
    setBusy(true);
    setMessage('');
    try {
      const created = await createOnramp(orderNgn(), idemKey());
      setOrder(created);
      rememberOrder(created.id);
      setStep('account');
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Something went wrong. Try again.';
      if (text === 'kyc') {
        close();
        setKycSheetOpen(true);
      } else {
        setMessage(text);
      }
    } finally {
      setBusy(false);
    }
  }

  async function iHavePaid() {
    const current = order();
    if (!current || busy()) return;
    setBusy(true);
    try {
      setOrder(await refreshOnramp(current.id));
    } catch {
      // Poll keeps running; silence transient failures.
    } finally {
      setBusy(false);
    }
  }

  function startAgain() {
    forgetOrder();
    setOrder(undefined);
    setNgnInput('');
    setUsdc(0);
    setMessage('');
    setStep('amount');
  }

  function done() {
    forgetOrder();
    setOrder(undefined);
    setNgnInput('');
    setStep('amount');
    close();
    // Spenda's refreshPostTransactionHomeData: the money event just settled,
    // so the home number and the transactions teaser repaint together.
    void refreshBalance();
    void refreshActivity();
  }

  return (
    <Sheet open={props.open} onClose={close}>
      <div class="bt">
        <Switch>
          {/* ---- Amount ---- */}
          <Match when={step() === 'amount'}>
            <header class="bt__head">
              <h2 class="bt__title">Deposit</h2>
              <p class="bt__sub">Bank Transfer · NGN → USDC</p>
            </header>
            <div class="bt__amount-wrap">
              <span class="bt__naira">₦</span>
              <input
                class="bt__amount"
                inputmode="decimal"
                placeholder="0"
                value={ngnInput()}
                onInput={(event) => setNgnInput(event.currentTarget.value.replace(/[^0-9.]/g, ''))}
              />
            </div>
            <Show when={usdc() > 0} fallback={<p class="bt__quote">Up to $1,000 per deposit</p>}>
              <p class="bt__quote">
                ≈ {usdc().toFixed(2)} USDC · ₦{Math.round(rate()).toLocaleString()}/$1
              </p>
            </Show>
            <button class="bt__cta" type="button" disabled={!(usdc() > 0)} onClick={toConfirm}>
              Continue
            </button>
          </Match>

          {/* ---- Deposit Instruction (Spenda consent sheet) ---- */}
          <Match when={step() === 'confirm'}>
            <div class="bt__instruction">
              <span class="bt__info-icon" aria-hidden="true">i</span>
              <h2 class="bt__title">Deposit Instruction</h2>
              <p class="bt__desc">
                You are buying ≈{orderUsdc().toFixed(2)} USDC. Transfer exactly{' '}
                {formatNgn(orderNgn())} in a single transfer — the fee is already
                included, so this is the whole amount. The account accepts one
                payment, expires, and the rate is locked for this deposit only.
              </p>
              <label class="bt__agree">
                <input
                  type="checkbox"
                  checked={agreed()}
                  onChange={(event) => setAgreed(event.currentTarget.checked)}
                />
                <span>I agree to the deposit instruction above </span>
              </label>
              <button
                class="bt__cta"
                type="button"
                disabled={!agreed() || busy()}
                onClick={() => void generateAccount()}
              >
                {busy() ? 'Generating account…' : 'Generate Account'}
              </button>
              <button class="bt__link" type="button" onClick={() => setStep('amount')}>
                Back
              </button>
            </div>
          </Match>

          {/* ---- Account + lifecycle ---- */}
          <Match when={step() === 'account'}>
            <Switch>
              <Match when={lifecycle() === 'initiated'}>
                <header class="bt__head">
                  <h2 class="bt__title">Transfer {formatNgn(order()?.amount_ngn)}</h2>
                  <p class="bt__sub">
                    One transfer, exact amount · expires in {expiresIn()}
                  </p>
                </header>
                <div class="bt__details">
                  <button
                    class="bt__row"
                    type="button"
                    onClick={() => copy(order()?.account_number ?? '', 'Account Number Copied')}
                  >
                    <span class="bt__label">Account Number:</span>
                    <span class="bt__value">{order()?.account_number}</span>
                    <span class="bt__copy" aria-label="Copy account number">⧉</span>
                  </button>
                  <div class="bt__row">
                    <span class="bt__label">Bank Name:</span>
                    <span class="bt__value">{order()?.bank_name}</span>
                  </div>
                  <div class="bt__row">
                    <span class="bt__label">Account name:</span>
                    <span class="bt__value bt__value--wrap">{order()?.account_name}</span>
                  </div>
                  <button
                    class="bt__row"
                    type="button"
                    onClick={() =>
                      copy(String(Number(order()?.amount_ngn ?? 0)), 'Amount Copied')}
                  >
                    <span class="bt__label">Amount:</span>
                    <span class="bt__value">{formatNgn(order()?.amount_ngn)}</span>
                    <span class="bt__copy" aria-label="Copy amount">⧉</span>
                  </button>
                  <Show when={order()?.fee}>
                    <div class="bt__row bt__row--last">
                      <span class="bt__label">Fee (included):</span>
                      {/* NGN mode: the user pays exactly amount_ngn; this fee is
                          deducted from the USDC delivered, not added on top.
                          Linq denominates it in USDC; show its naira cost too. */}
                      <span class="bt__value">
                        {Number(order()?.fee).toFixed(2)} USDC
                        {Number(order()?.rate) > 0
                          ? ` · ≈${formatNgn(Math.round(Number(order()?.fee) * Number(order()?.rate)))}`
                          : ''}
                      </span>
                    </div>
                  </Show>
                </div>
                <p class="bt__banner">
                  The account name may differ from Hie — it belongs to our
                  payment partner.
                </p>
                <button
                  class="bt__cta"
                  type="button"
                  disabled={busy()}
                  onClick={() => void iHavePaid()}
                >
                  {busy() ? 'Checking…' : 'I have Paid'}
                </button>
              </Match>

              <Match when={lifecycle() === 'processing'}>
                <div class="bt__state">
                  <span class="bt__spinner" />
                  <h2 class="bt__title">Processing</h2>
                  <p class="bt__desc">
                    {order()?.status || 'Payment received — sending your USDC.'}
                  </p>
                  <p class="bt__sub">This page updates automatically.</p>
                </div>
              </Match>

              <Match when={lifecycle() === 'completed'}>
                <div class="bt__state">
                  <span class="bt__success">✓</span>
                  <h2 class="bt__title">Deposit Received</h2>
                  <p class="bt__desc">
                    {order()?.amount_stablecoin} USDC is in your wallet.
                  </p>
                  <button class="bt__cta" type="button" onClick={done}>
                    Done
                  </button>
                </div>
              </Match>

              <Match when={lifecycle() === 'expired'}>
                <div class="bt__state">
                  <h2 class="bt__title">This account has expired</h2>
                  <p class="bt__desc">
                    Don’t pay into it. Start again to get a fresh account and rate.
                  </p>
                  <button class="bt__cta" type="button" onClick={startAgain}>
                    Start again
                  </button>
                </div>
              </Match>

              <Match when={lifecycle() === 'failed' || lifecycle() === 'unknown'}>
                <div class="bt__state">
                  <h2 class="bt__title">Transfer failed</h2>
                  <p class="bt__desc">Something went wrong while processing transfer.</p>
                  <button class="bt__cta" type="button" onClick={startAgain}>
                    Start again
                  </button>
                </div>
              </Match>
            </Switch>
          </Match>
        </Switch>

        <Show when={message()}>
          <p class="bt__error" role="status">{message()}</p>
        </Show>
        <Show when={toast()}>
          <p class="bt__toast" role="status">{toast()}</p>
        </Show>
      </div>
    </Sheet>
  );
}
