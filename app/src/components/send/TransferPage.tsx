import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { useNavigate } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import Avatar from '../Avatar';
import Sheet from '../Sheet';
import { PhIcon } from '../home/icons';
import { CATEGORIES, CategorySheet, OutcomeMark, magnitude } from './parts';
import { refreshActivity } from '../../lib/activity';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { withBase } from '../../lib/base';
import { quoteOfframp } from '../../lib/offramp';
import {
  TransferApiError,
  getTransfer,
  payeeName,
  prepareTransfer,
  sendTransfer,
  shortAddress,
  transferName,
  type Payee,
  type PreparedTransfer,
  type TagTransfer,
} from '../../lib/transfers';
import { PasskeyCancelled, signChallenge } from '../../lib/webauthn';
import '../../routes/send/bank.css';
import '../../routes/send/tag.css';

// Paying someone in USDC, once the page has worked out who: amount ->
// Reminder -> cashier -> outcome (OPay's IMG_1183-1185). Hie tags and wallet
// addresses both use it, so there is one place where money is sent.

/** Prepared payments are good for 10 minutes; start again a little before. */
const PREPARED_FOR_MS = 8 * 60_000;
const MIN_USDC = 0.01;
const CHIPS = ['1', '5', '10', '25'];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];
/** The four OPay puts on the page itself. */
const TOP_CATEGORIES = ['Food & Dining', 'Groceries', 'Bills & Utilities', 'Family & Friends'].map(
  (label) => CATEGORIES.flatMap((group) => group.items).find((item) => item.label === label)!,
);

type Outcome =
  | { kind: 'sending' | 'sent' | 'checking'; transfer: TagTransfer }
  | { kind: 'failed'; reason: string; transfer?: undefined }
  | { kind: 'returned'; transfer: TagTransfer };

const OUTCOME_TITLES: Record<Outcome['kind'], string> = {
  sending: 'Sending your money',
  sent: 'Transfer successful',
  checking: 'Checking your transfer',
  failed: 'Transfer failed',
  returned: 'Your money came back',
};

/** Digits and one point, at most two decimals: what a person means by money. */
function cleanAmount(text: string): string {
  const [whole = '', ...rest] = text.replace(/[^0-9.]/g, '').split('.');
  const digits = whole.replace(/^0+(?=\d)/, '').slice(0, 7);
  return rest.length > 0 ? `${digits || '0'}.${rest.join('').slice(0, 2)}` : digits;
}

export default function TransferPage(props: {
  title: string;
  /** Who is being paid. Until this is set, `children` is shown to find them. */
  payee: Payee | undefined;
  /** Go back to finding someone. */
  onChange: () => void;
  /** The user approved a payment to this payee. */
  onApproved?: (payee: Payee) => void;
  /** More to fill in beside the amount. */
  extra?: JSX.Element;
  children: JSX.Element;
}) {
  const navigate = useNavigate();
  const payee = () => props.payee;

  const [amount, setAmount] = createSignal('');
  const [remark, setRemark] = createSignal('');
  const [category, setCategory] = createSignal('');
  const [rate, setRate] = createSignal<number | undefined>(undefined);
  const [touch, setTouch] = createSignal(false);
  const [padOpen, setPadOpen] = createSignal(false);

  const [categoryOpen, setCategoryOpen] = createSignal(false);
  const [reminderOpen, setReminderOpen] = createSignal(false);
  const [cashierOpen, setCashierOpen] = createSignal(false);
  const [prepared, setPrepared] = createSignal<PreparedTransfer | undefined>(undefined);
  const [busy, setBusy] = createSignal(false);
  const [sending, setSending] = createSignal(false);
  const [message, setMessage] = createSignal('');
  const [outcome, setOutcome] = createSignal<Outcome | undefined>(undefined);

  /** Rounded down: never offer a cent the wallet doesn't have. */
  const spendable = () => (Math.floor(usdcAmount() * 100 + 1e-6) / 100).toFixed(2);
  const usdc = () => Number(amount()) || 0;
  const overBalance = () => usdc() > usdcAmount() + 1e-9;
  const canConfirm = () => usdc() >= MIN_USDC && !overBalance();
  const inNaira = () =>
    rate() && usdc() > 0
      ? `≈ ₦${(usdc() * rate()!).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`
      : '';

  onSettled(() => {
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    void refreshBalance();
    // Only for the "≈ ₦" hint, so a failure just hides it.
    void quoteOfframp(1).then(
      (quote) => setRate(quote.rate),
      () => {},
    );
  });

  createEffect(
    () => props.payee,
    (to) => {
      if (!to) return;
      setMessage('');
      setPrepared(undefined);
      setPadOpen(touch());
      window.scrollTo(0, 0);
    },
  );

  function back() {
    setMessage('');
    if (props.payee) props.onChange();
    else navigate(withBase('/send'));
  }

  function press(key: string) {
    setAmount(cleanAmount(key === 'back' ? amount().slice(0, -1) : amount() + key));
  }

  const paymentKey = () => JSON.stringify([payee()?.tag, payee()?.address, payee()?.memo, payee()?.memoType, amount(), remark(), category()]);
  let prepareSeq = 0;
  let preparedFor = '';
  let preparedAt = 0;
  const isFresh = () =>
    Boolean(prepared()) &&
    preparedFor === paymentKey() &&
    Date.now() - preparedAt < PREPARED_FOR_MS;

  /** Gets the transfer and passkey request ready. No money moves here. */
  async function prepare() {
    const to = payee();
    if (!to) return;
    const seq = ++prepareSeq;
    const key = paymentKey();
    setPrepared(undefined);
    setMessage('');
    try {
      const next = await prepareTransfer({
        to,
        amountUsdc: usdc().toFixed(2),
        note: remark(),
        category: category(),
      });
      if (seq !== prepareSeq) return;
      preparedFor = key;
      preparedAt = Date.now();
      setPrepared(next);
    } catch (error) {
      if (seq !== prepareSeq) return;
      setMessage(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    }
  }

  function confirmAmount() {
    if (!canConfirm()) return;
    setReminderOpen(true);
    // Done while they read the reminder, so Pay opens the passkey at once.
    if (!isFresh()) void prepare();
  }

  /** Shows how it ended, unless the user closed the pop-up in the meantime. */
  function finish(result: Outcome) {
    if (outcome()?.kind === 'sending') setOutcome(result);
  }

  async function pay() {
    if (busy()) return;
    const ready = prepared();
    if (!ready || !isFresh()) {
      void prepare();
      return;
    }
    setBusy(true);
    setSending(false);
    setMessage('');
    try {
      const credential = await signChallenge(ready.publicKey);
      // Approved: nothing left for the user to do, so don't hold them here.
      setSending(true);
      setPrepared(undefined);
      setCashierOpen(false);
      setOutcome({ kind: 'sending', transfer: ready.transfer });
      if (props.payee) props.onApproved?.(props.payee);
      const transfer = await sendTransfer(ready.transfer, credential);
      const { state } = transfer;
      finish({ kind: state === 'sent' || state === 'returned' ? state : 'checking', transfer });
    } catch (error) {
      if (error instanceof PasskeyCancelled) {
        setMessage('Cancelled. Nothing was sent.');
      } else if (error instanceof TransferApiError) {
        finish({ kind: 'failed', reason: error.message });
      } else {
        setMessage(error instanceof Error ? error.message : 'Something went wrong. Try again.');
      }
    } finally {
      setBusy(false);
      setSending(false);
      void refreshBalance();
      void refreshActivity();
    }
  }

  // Follow a payment the network hasn't confirmed yet until it has.
  createEffect(
    () => {
      const current = outcome();
      return current?.kind === 'checking' ? current.transfer.id : undefined;
    },
    (id) => {
      if (!id) return;
      let stopped = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      // `unsent` only means "it failed" once the server has had it as sending.
      let seenSending = false;
      const look = async () => {
        const seen = await getTransfer(id).catch(() => undefined);
        if (stopped) return;
        if (seen?.state === 'sent' || seen?.state === 'returned') {
          setOutcome({ kind: seen.state, transfer: seen });
          void refreshBalance();
          void refreshActivity();
          return;
        }
        if (seen?.state === 'sending') seenSending = true;
        if (seen?.state === 'unsent' && seenSending) {
          setOutcome({ kind: 'failed', reason: 'The network did not take this payment.' });
          return;
        }
        timer = setTimeout(() => void look(), 1000);
      };
      timer = setTimeout(() => void look(), 1000);
      return () => {
        stopped = true;
        clearTimeout(timer);
      };
    },
  );

  /** Leaves the finished payment, for home or its receipt. */
  function leave(receiptId?: string) {
    setOutcome(undefined);
    navigate(withBase(receiptId ? `/receipt/t-${receiptId}` : '/'));
  }

  function closeOutcome() {
    if (outcome()?.kind === 'failed') setOutcome(undefined);
    else leave();
  }

  return (
    <main class={{ ob: true, tg: true, 'tg--pad': Boolean(props.payee) && padOpen() }}>
      <Title>{props.title} · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <button class="ob__back" type="button" onClick={() => back()} aria-label="Back">
            ‹
          </button>
          <h1 class="ob__bar-title">{props.title}</h1>
          <a class="ob__history" href={withBase('/activity')}>
            History
          </a>
        </header>

        <Show when={props.payee} fallback={props.children}>
            <Show when={payee()}>
              {(to) => (
                <div class="ob__payee">
                  <Avatar
                    name={to().tag ?? to().label ?? 'W'}
                    seed={to().tag ?? to().address}
                    size={56}
                  />
                  <span class="ob__payee-names">
                    <p class="ob__payee-name">{payeeName(to())}</p>
                    <p class="ob__payee-bank">
                      {to().tag
                        ? 'Hie user'
                        : to().label
                          ? shortAddress(to().address!)
                          : 'Stellar wallet'}
                    </p>
                  </span>
                </div>
              )}
            </Show>

            <div class="ob__amount-card tg__amount-card">
              <span class="tg__free">No Transaction Fees</span>
              <p class="ob__amount-label">Amount</p>
              <Show when={magnitude(usdc())}>
                <span class="ob__magnitude tg__magnitude">{magnitude(usdc())}</span>
              </Show>
              <div class={{ 'ob__amount-input-wrap': true, 'tg__amount--on': padOpen() }}>
                <span class="ob__amount-prefix">USDC</span>
                <input
                  class="ob__amount-input"
                  aria-label="Amount in USDC"
                  inputmode={touch() ? 'none' : 'decimal'}
                  placeholder={`${MIN_USDC}-${spendable()}`}
                  value={amount()}
                  onFocus={() => setPadOpen(touch())}
                  onInput={(event) => {
                    const next = cleanAmount(event.currentTarget.value);
                    event.currentTarget.value = next;
                    setAmount(next);
                  }}
                />
              </div>
              <p class="tg__naira">{inNaira()}</p>
              <div class="ob__chips tg__chips">
                <For each={CHIPS}>
                  {(chip) => (
                    <button class="ob__chip" type="button" onClick={() => setAmount(chip)}>
                      ${chip}
                    </button>
                  )}
                </For>
                <button
                  class="ob__chip"
                  type="button"
                  onClick={() => setAmount(spendable())}
                >
                  Max
                </button>
              </div>
            </div>

            <Show when={overBalance()}>
              <p class="ob__tips">
                That's more than your balance of {spendable()} USDC.
              </p>
            </Show>

            <div class="ob__field-card">
              <p class="ob__amount-label">Remark</p>
              <input
                class="ob__field-input"
                aria-label="Remark"
                placeholder={
                  payee()?.tag ? "What's this for?  (Optional)" : 'Note to yourself  (Optional)'
                }
                maxlength="60"
                value={remark()}
                onFocus={() => setPadOpen(false)}
                onInput={(event) => setRemark(event.currentTarget.value)}
              />
            </div>

            <div onFocusIn={() => setPadOpen(false)}>{props.extra}</div>

            <div class="ob__field-card">
              <button class="ob__cat-head" type="button" onClick={() => setCategoryOpen(true)}>
                <span>
                  <p class="ob__amount-label">Category</p>
                  <p class="ob__cat-hint">Only visible to you (optional)</p>
                </span>
                <span class="ob__cat-more">More ›</span>
              </button>
              <div class="ob__cat-row">
                <For each={TOP_CATEGORIES}>
                  {(item) => (
                    <button
                      class={{
                        'ob__cat-cell': true,
                        'ob__cat-cell--on': category() === item.label,
                      }}
                      type="button"
                      onClick={() => setCategory(category() === item.label ? '' : item.label)}
                    >
                      <span class="ob__cat-ic">
                        <PhIcon name={item.icon} size={20} />
                      </span>
                      {item.label}
                    </button>
                  )}
                </For>
              </div>
              <Show when={category() && !TOP_CATEGORIES.some((item) => item.label === category())}>
                <p class="tg__picked">{category()}</p>
              </Show>
            </div>

            <Show
              when={padOpen()}
              fallback={
                <button
                  class="ob__confirm"
                  type="button"
                  disabled={!canConfirm()}
                  onClick={() => confirmAmount()}
                >
                  Confirm
                </button>
              }
            >
              <div class="tg__pad">
                <For each={KEYS}>
                  {(key) => (
                    <button
                      class={{ tg__key: true, 'tg__key--zero': key === '0' }}
                      type="button"
                      onClick={() => press(key)}
                    >
                      {key}
                    </button>
                  )}
                </For>
                <button
                  class="tg__key tg__key--back"
                  type="button"
                  aria-label="Delete"
                  onClick={() => press('back')}
                >
                  <DeleteIcon />
                </button>
                <button
                  class="tg__key tg__key--confirm"
                  type="button"
                  disabled={!canConfirm()}
                  onClick={() => confirmAmount()}
                >
                  Confirm
                </button>
              </div>
            </Show>
        </Show>

        <CategorySheet
          open={categoryOpen()}
          value={category()}
          onPick={setCategory}
          onClose={() => setCategoryOpen(false)}
        />

        {/* ---- Reminder (IMG_1184) ---- */}
        <Sheet open={reminderOpen()} onClose={() => setReminderOpen(false)}>
          <div class="tg__reminder">
            <p class="ob__review-title">Reminder</p>
            <p class="tg__reminder-text">
              Double check the transfer details before you proceed. Please note that successful
              transfers cannot be reversed.
            </p>
            <div class="ob__cashier-card">
              <p class="tg__reminder-head">Transaction Details</p>
              <div class="ob__crow">
                <span class="ob__clabel">{payee()?.tag ? 'Hie Tag' : 'Wallet'}</span>
                <span class="ob__cvalue">{payee() && payeeName(payee()!)}</span>
              </div>
              <Show when={!payee()?.tag && payee()?.address}>
                {(address) => (
                  <>
                    <p class="tg__address">{address()}</p>
                    <div class="ob__crow">
                      <span class="ob__clabel">
                        {payee()?.memoType === 'id' ? 'Memo (ID)' : 'Memo'}
                      </span>
                      <span class="ob__cvalue tg__memo-value">{payee()?.memo || 'None'}</span>
                    </div>
                    <Show when={!payee()?.memo && address().startsWith('G')}>
                      <p class="tg__check">
                        Sending to an exchange? Go back and add its memo, or your money could get
                        stuck.
                      </p>
                    </Show>
                    <div class="ob__crow">
                      <span class="ob__clabel">Network</span>
                      <span class="ob__cvalue">Stellar</span>
                    </div>
                  </>
                )}
              </Show>
              <div class="ob__crow">
                <span class="ob__clabel">Amount</span>
                <span class="ob__cvalue">
                  <Show when={magnitude(usdc())}>
                    <span class="tg__mini-mag">{magnitude(usdc())}</span>
                  </Show>
                  {usdc().toFixed(2)} USDC
                </span>
              </div>
            </div>
            <div class="ob__review-actions">
              <button class="ob__recheck" type="button" onClick={() => setReminderOpen(false)}>
                Recheck
              </button>
              <button
                class="ob__continue"
                type="button"
                onClick={() => {
                  setReminderOpen(false);
                  setCashierOpen(true);
                }}
              >
                Continue
              </button>
            </div>
          </div>
        </Sheet>

        {/* ---- Cashier (IMG_1185) ---- */}
        <Sheet open={cashierOpen()} onClose={() => (busy() ? undefined : setCashierOpen(false))}>
          <div class="ob__cashier">
            <div class="ob__cashier-top">
              <button
                class="tg__close"
                type="button"
                aria-label="Close"
                disabled={busy()}
                onClick={() => setCashierOpen(false)}
              >
                ×
              </button>
              <span class="ob__cashier-hint">Secured by your passkey</span>
            </div>
            <p class="ob__cashier-amount">{usdc().toFixed(2)} USDC</p>
            <Show when={busy()}>
              <div class="ob__authwait">
                <span class="ob__authwait-ring" />
                <p class="ob__authwait-text">
                  {sending() ? 'Sending your money…' : 'Confirm with your passkey…'}
                </p>
              </div>
            </Show>
            <div class="ob__cashier-card">
              <div class="ob__crow">
                <span class="ob__clabel">{payee()?.tag ? 'Hie Tag' : 'Wallet'}</span>
                <span class="ob__cvalue ob__cvalue--bank">
                  <Avatar
                    name={payee()?.tag ?? payee()?.label ?? 'W'}
                    seed={payee()?.tag ?? payee()?.address}
                    size={24}
                  />
                  {payee() && payeeName(payee()!)}
                </span>
              </div>
              <div class="ob__crow">
                <span class="ob__clabel">Amount</span>
                <span class="ob__cvalue">
                  {usdc().toFixed(2)} USDC {inNaira() && `(${inNaira()})`}
                </span>
              </div>
              <div class="ob__crow">
                <span class="ob__clabel">Fee</span>
                <span class="ob__cvalue">Free</span>
              </div>
            </div>
            <p class="ob__pm-label">Payment Method</p>
            <div class="ob__pm-card">
              <div class="ob__pm-row">
                <span>Available Balance ({spendable()} USDC)</span>
                <span class="ob__pm-check">✓</span>
              </div>
              <div class="ob__pm-sub">
                <span>Hie Wallet</span>
                <span>-{usdc().toFixed(2)} USDC</span>
              </div>
            </div>
            <Show when={message()}>
              <p class="ob__error" role="alert">
                {message()}
              </p>
            </Show>
            <button
              class="ob__confirm ob__confirm--sheet"
              type="button"
              disabled={busy() || (!prepared() && !message())}
              onClick={() => void pay()}
            >
              {sending()
                ? 'Sending…'
                : busy()
                  ? 'Waiting for passkey…'
                  : prepared()
                    ? 'Pay'
                    : message()
                      ? 'Try again'
                      : 'Getting ready…'}
            </button>
          </div>
        </Sheet>

        {/* ---- Outcome, the same pop-up as bank transfers ---- */}
        <Sheet open={Boolean(outcome())} onClose={() => closeOutcome()}>
          <Show when={outcome()}>
            {(result) => (
              <div class="ob__outcome" role="status">
                <OutcomeMark kind={markOf(result().kind)} />
                <p class="ob__outcome-title">{OUTCOME_TITLES[result().kind]}</p>
                <p class="ob__outcome-text">{outcomeText(result())}</p>
                <div class="ob__outcome-actions">
                  <Show
                    when={placed(result())}
                    fallback={
                      <button class="ob__continue" type="button" onClick={() => closeOutcome()}>
                        OK
                      </button>
                    }
                  >
                    {(transfer) => (
                      <>
                        <button
                          class="ob__recheck"
                          type="button"
                          onClick={() => leave(transfer().id)}
                        >
                          View Receipt
                        </button>
                        <button class="ob__continue" type="button" onClick={() => leave()}>
                          Done
                        </button>
                      </>
                    )}
                  </Show>
                </div>
              </div>
            )}
          </Show>
        </Sheet>
      </div>
    </main>
  );
}

const markOf = (kind: Outcome['kind']) =>
  kind === 'sending' ? 'checking' : kind === 'returned' ? 'failed' : kind;

const placed = (result: Outcome) => (result.kind === 'failed' ? undefined : result.transfer);

function outcomeText(result: Outcome): string {
  if (result.kind === 'failed') return `${result.reason} No money left your wallet.`;
  if (result.kind === 'sending') {
    return `${Number(result.transfer.amount_usdc).toFixed(2)} USDC is on its way to ${transferName(result.transfer)}. It usually takes ${result.transfer.memo ? '10 to 20' : '5 to 10'} seconds. You can leave this page.`;
  }
  if (result.kind === 'returned') {
    return `${transferName(result.transfer)} couldn't take this payment, so your USDC is back in your wallet.`;
  }
  if (result.kind === 'checking' && result.transfer.memo) {
    return "It's on its way with your memo. This can take a minute. Don't send it again. The receipt will show when it arrives.";
  }
  if (result.kind === 'checking') {
    return "The network hasn't answered yet. Don't send it again. The receipt will show what happened.";
  }
  return `${transferName(result.transfer)} has received ${Number(result.transfer.amount_usdc).toFixed(2)} USDC.`;
}

const DeleteIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" class="tg__line" aria-hidden="true">
    <path d="M8 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8l-6-7 6-7ZM11 9.5l5 5M16 9.5l-5 5" />
  </svg>
);
