import { Title } from '@solidjs/meta';
import { For, Match, Show, Switch, createEffect, createSignal } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import { Portal } from '@solidjs/web';
import Sheet from '../../components/Sheet';
import { PhIcon, type IconName } from '../../components/home/icons';
import { kyc, setKycSheetOpen } from '../../lib/kyc';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { refreshActivity } from '../../lib/activity';
import { PasskeyCancelled, signChallenge } from '../../lib/webauthn';
import { naira } from '../../lib/receipt';
import {
  OfframpApiError,
  createBeneficiary,
  listBanks,
  listBeneficiaries,
  preparePayment,
  quoteOfframp,
  sendPayment,
  type Bank,
  type Beneficiary,
  type OfframpOrder,
  type PreparedPayment,
} from '../../lib/offramp';
import { withBase } from '../../lib/base';
import { likelyBanks } from '../../lib/nuban';
import './bank.css';

// Transfer to Bank Account — OPay's complete flow, transcribed from the
// eight live screens (opaflow/IMG_1167-1174) onto Hie's dark/ash tokens:
//
//   recipient  account input (clear ×) + Select Bank; a notched bubble
//              suggests the likely banks the moment 10 digits land
//              (NUBAN check digit + phone-shaped wallets); the resolved
//              name rides in a check pill
//   review     "Transfer to" modal — Name / Bank / Account No. in
//              labeled tabs over dashed dividers, the cannot-be-reversed
//              warning, Recheck · Continue
//   amount     payee header · amount card with the magnitude tag
//              ("Hundreds") + quick chips · Remark (optional) ·
//              Category ("Only visible to you") with the full sheet
//   cashier    big amount · Bank/Account/Name/Amount rows · Payment Method
//              card (balance, allocation line) · Pay. The order is prepared
//              while this is being read, so Pay opens the passkey at once.
//   outcome    Spenda's "Transfer sent" pop-up: View Receipt · Done
type Step = 'home' | 'selectBank' | 'amount';

/** Orders are good for 10 minutes; start again a little before that. */
const PREPARED_FOR_MS = 8 * 60_000;

type Outcome =
  | { kind: 'sent' | 'checking'; order: OfframpOrder }
  | { kind: 'failed'; reason: string };

const ngn = (value: number) =>
  `₦${value.toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

/** OPay prints account numbers in 3-3-4 groups, e.g. "123 456 7890". */
const spacedAcct = (digits: string) =>
  [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join(' ');

/** OPay's anti-fat-finger magnitude tag over the amount ("Hundreds"). */
function magnitude(value: number): string {
  if (value >= 1_000_000) return 'Millions';
  if (value >= 100_000) return 'Hundred thousands';
  if (value >= 10_000) return 'Ten thousands';
  if (value >= 1_000) return 'Thousands';
  if (value >= 100) return 'Hundreds';
  if (value >= 10) return 'Tens';
  return '';
}

/** OPay's Select Category sheet (IMG_1171), with our icon set. */
const CATEGORIES: { group: string; items: { label: string; icon: IconName }[] }[] = [
  {
    group: 'Daily Life',
    items: [
      { label: 'Food & Dining', icon: 'receipt' },
      { label: 'Groceries', icon: 'squares-four' },
      { label: 'Transport', icon: 'map-pin' },
      { label: 'Airtime & Data', icon: 'phone-call' },
      { label: 'Bills & Utilities', icon: 'wifi-high' },
    ],
  },
  {
    group: 'Personal Spending',
    items: [
      { label: 'Shopping', icon: 'credit-card' },
      { label: 'Rent & Housing', icon: 'house' },
      { label: 'Healthcare', icon: 'plus' },
      { label: 'Education', icon: 'chart-line-up' },
      { label: 'Entertainment', icon: 'television-simple' },
      { label: 'Family & Friends', icon: 'user' },
    ],
  },
];

export default function TransferToBank() {
  const navigate = useNavigate();
  const [step, setStep] = createSignal<Step>('home');
  const [message, setMessage] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [sending, setSending] = createSignal(false);

  const [saved, setSaved] = createSignal<Beneficiary[] | undefined>(undefined);
  const [banks, setBanks] = createSignal<Bank[]>([]);
  const [acct, setAcct] = createSignal('');
  const [bank, setBank] = createSignal<Bank | undefined>(undefined);
  const [bankQuery, setBankQuery] = createSignal('');
  const [resolving, setResolving] = createSignal(false);
  const [payee, setPayee] = createSignal<Beneficiary | undefined>(undefined);

  // OPay's layered confirmations: the review modal and the cashier sheet.
  const [reviewOpen, setReviewOpen] = createSignal(false);
  const [cashierOpen, setCashierOpen] = createSignal(false);
  const [categoryOpen, setCategoryOpen] = createSignal(false);

  const [usdcInput, setUsdcInput] = createSignal('');
  const [remark, setRemark] = createSignal('');
  const [category, setCategory] = createSignal('');
  const [quote, setQuote] = createSignal<{ ngn: number; rate: number } | undefined>(undefined);
  const [prepared, setPrepared] = createSignal<PreparedPayment | undefined>(undefined);
  const [outcome, setOutcome] = createSignal<Outcome | undefined>(undefined);

  const usdc = () => Number(usdcInput()) || 0;
  const overBalance = () => usdc() > usdcAmount() + 1e-9;
  // Nigerian NIP payouts floor at ₦100 (OPay's own band starts there) and
  // the backend now rejects below it — catch it here with a clear message.
  const MIN_NGN = 100;
  const belowMin = () => usdc() > 0 && quote() !== undefined && quote()!.ngn < MIN_NGN;
  const candidates = () => likelyBanks(acct(), banks());

  if (typeof window !== 'undefined') {
    void refreshBalance();
    void listBeneficiaries().then(setSaved, () => setSaved([]));
    void listBanks().then(setBanks, () => {});
  }

  // The sync: bank + 10 digits fires the name enquiry in the background
  // (POST /offramp/beneficiaries -> Linq /b2b/verifybank), sequence-guarded
  // so edits can't land a stale name.
  let resolveSeq = 0;
  createEffect(
    () =>
      step() === 'home' && bank() && acct().length === 10
        ? `${bank()!.bank_code}:${acct()}`
        : '',
    (key) => {
      const seq = ++resolveSeq;
      if (!key) {
        // The key empties both when the user edits the number (stale name
        // must go) and when the step changes (compute gates on 'home').
        // Only the edit invalidates the payee — leaving the step must keep
        // it, or the amount header, cashier and Pay all lose their target.
        if (step() === 'home') {
          setPayee(undefined);
          setMessage('');
        }
        setResolving(false);
        return;
      }
      setPayee(undefined);
      setMessage('');
      const [code, number] = key.split(':');
      setResolving(true);
      createBeneficiary(code!, number!).then(
        (created) => {
          if (seq !== resolveSeq) return;
          setResolving(false);
          setSaved((list) => [created, ...(list ?? []).filter((x) => x.id !== created.id)]);
          setPayee(created);
        },
        (error: unknown) => {
          if (seq !== resolveSeq) return;
          setResolving(false);
          setMessage(error instanceof Error ? error.message : 'Could not confirm that account.');
        },
      );
    },
  );

  // Live sell-side quote while typing the amount.
  let quoteSeq = 0;
  createEffect(
    () => (step() === 'amount' ? usdc() : 0),
    (amount) => {
      const seq = ++quoteSeq;
      if (!(amount > 0)) {
        setQuote(undefined);
        return;
      }
      quoteOfframp(amount).then(
        (q) => {
          if (seq === quoteSeq) setQuote({ ngn: q.amount_ngn, rate: q.rate });
        },
        () => {
          if (seq === quoteSeq) setQuote(undefined);
        },
      );
    },
  );

  const filteredBanks = () => {
    const q = bankQuery().trim().toLowerCase();
    return q ? banks().filter((b) => b.name.toLowerCase().includes(q)) : banks();
  };

  const grouped = () => {
    const groups: { letter: string; banks: Bank[] }[] = [];
    for (const b of filteredBanks()) {
      const letter = (b.name[0] ?? '#').toUpperCase();
      const last = groups[groups.length - 1];
      if (last && last.letter === letter) last.banks.push(b);
      else groups.push({ letter, banks: [b] });
    }
    return groups;
  };

  function choose(beneficiary: Beneficiary) {
    setPayee(beneficiary);
    setAcct(beneficiary.account_number);
    setBank(banks().find((b) => b.bank_code === beneficiary.bank_code));
    setMessage('');
    setStep('amount');
  }

  /** ID comes first. The sheet for it lives on the home screen. */
  function askForKyc() {
    setCashierOpen(false);
    setKycSheetOpen(true);
    navigate(withBase('/'));
  }

  let prepareSeq = 0;
  let preparedFor = '';
  let preparedAt = 0;

  const paymentKey = () => `${payee()?.id}:${usdc()}`;
  const preparedIsFresh = () =>
    preparedFor === paymentKey() && Date.now() - preparedAt < PREPARED_FOR_MS;

  /** Gets the order and passkey request ready. No money moves here. */
  async function prepare() {
    const to = payee();
    if (!to) return;
    const seq = ++prepareSeq;
    const key = paymentKey();
    setPrepared(undefined);
    setMessage('');
    try {
      const next = await preparePayment({ amountStablecoin: usdc(), beneficiaryId: to.id });
      if (seq !== prepareSeq) return;
      preparedFor = key;
      preparedAt = Date.now();
      setPrepared(next);
    } catch (error) {
      if (seq !== prepareSeq) return;
      const text = error instanceof Error ? error.message : 'Something went wrong. Try again.';
      if (text === 'kyc') askForKyc();
      else setMessage(text);
    }
  }

  function openCashier() {
    if (kyc() && !kyc()?.verified) {
      askForKyc();
      return;
    }
    setMessage('');
    setCashierOpen(true);
    if (!prepared() || !preparedIsFresh()) void prepare();
  }

  async function pay() {
    if (busy()) return;
    const ready = prepared();
    if (!ready) {
      if (message()) void prepare(); // "Try again" after a failed prepare
      return;
    }
    if (!preparedIsFresh()) {
      await prepare();
      if (prepared()) setMessage('The rate was refreshed. Check it and tap Pay again.');
      return;
    }
    setBusy(true);
    setSending(false);
    setMessage('');
    try {
      const credential = await signChallenge(ready.publicKey);
      setSending(true);
      const order = await sendPayment(ready.order, credential);
      setOutcome({ kind: order.deposit_state === 'sent' ? 'sent' : 'checking', order });
      setPrepared(undefined);
      setCashierOpen(false);
    } catch (error) {
      if (error instanceof PasskeyCancelled) {
        setMessage(
          'Cancelled. Nothing was sent. Paying needs the passkey you created your wallet with.',
        );
      } else if (error instanceof OfframpApiError) {
        setPrepared(undefined);
        setCashierOpen(false);
        setOutcome({ kind: 'failed', reason: error.message });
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

  function closeOutcome() {
    if (outcome()?.kind === 'failed') setOutcome(undefined);
    else leave();
  }

  /** Leaves the finished payment, for home or its receipt. */
  function leave(receiptId?: string) {
    setOutcome(undefined);
    navigate(withBase(receiptId ? `/receipt/${receiptId}` : '/'));
  }

  function back() {
    setMessage('');
    if (step() === 'selectBank' || step() === 'amount') setStep('home');
    else navigate(withBase('/send'));
  }

  const scrollToLetter = (letter: string) => {
    document.getElementById(`ob-letter-${letter}`)?.scrollIntoView({ block: 'start' });
  };

  return (
    <main class="ob">
      <Title>Transfer to Bank · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <button class="ob__back" type="button" onClick={() => back()} aria-label="Back">
            ‹
          </button>
          <h1 class="ob__bar-title">
            {step() === 'selectBank' ? 'Select Bank' : 'Transfer To Bank Account'}
          </h1>
          <Show when={step() === 'home'}>
            <a class="ob__history" href={withBase('/activity')}>
              History
            </a>
          </Show>
        </header>

        <Switch>
          {/* ---- Recipient home (IMG_1167/1168) ---- */}
          <Match when={step() === 'home'}>
            <div class="ob__card">
              <p class="ob__label">Recipient Account</p>
              <div class="ob__acct-wrap">
                <input
                  class="ob__acct-input"
                  inputmode="numeric"
                  maxlength="10"
                  placeholder="Enter 10 digits Account Number"
                  value={acct()}
                  onInput={(e) => {
                    const digits = e.currentTarget.value.replace(/\D/g, '').slice(0, 10);
                    setAcct(digits);
                    // A new number invalidates a stale pick the moment the
                    // check digit rules it out.
                    const likely = likelyBanks(digits, banks());
                    if (
                      bank() &&
                      digits.length === 10 &&
                      likely.length > 0 &&
                      !likely.some((b) => b.bank_code === bank()!.bank_code)
                    ) {
                      setBank(undefined);
                    }
                  }}
                />
                <Show when={acct()}>
                  <button
                    class="ob__clear"
                    type="button"
                    aria-label="Clear"
                    onClick={() => {
                      setAcct('');
                      setBank(undefined);
                      setPayee(undefined);
                      setMessage('');
                    }}
                  >
                    ×
                  </button>
                </Show>
              </div>
              <button
                class={{ 'ob__bank-select': true, 'ob__bank-select--set': Boolean(bank()) }}
                type="button"
                onClick={() => setStep('selectBank')}
              >
                <Show when={bank()} fallback={<span>Select Bank</span>}>
                  <span class="ob__bank-chosen">
                    <BankLogo code={bank()!.bank_code} small />
                    {bank()!.name}
                  </span>
                </Show>
                <span class="ob__chev">›</span>
              </button>

              {/* The notched suggestion bubble (IMG_1167): likely banks for
                  the typed number — NUBAN math + phone-shaped wallets. */}
              <Show when={acct().length === 10 && !bank() && candidates().length > 0}>
                <div class="ob__bubble">
                  <For each={candidates()}>
                    {(b) => (
                      <button class="ob__bubble-row" type="button" onClick={() => setBank(b)}>
                        <BankLogo code={b.bank_code} />
                        <span class="ob__bubble-name">{b.name}</span>
                      </button>
                    )}
                  </For>
                </div>
              </Show>

              <Show when={resolving()}>
                <p class="ob__resolving">Confirming account name…</p>
              </Show>
              {/* The verified-name pill (IMG_1168): check + the bank's name. */}
              <Show when={payee()}>
                {(to) => (
                  <div class="ob__verified">
                    <span class="ob__verified-check">✓</span>
                    {to().account_name.toUpperCase()}
                  </div>
                )}
              </Show>
              <Show when={message()}>
                <p class="ob__error" style={{ margin: '12px 16px 0' }}>
                  {message()}
                </p>
              </Show>
              <button
                class="ob__btn"
                type="button"
                disabled={!payee() || resolving()}
                onClick={() => setReviewOpen(true)}
              >
                Next
              </button>
            </div>

            <Show when={(saved()?.length ?? 0) > 0}>
              <div class="ob__recents">
                <div class="ob__tabs">
                  <button class="ob__tab" type="button">
                    Recents
                  </button>
                  <button class="ob__tab ob__tab--off" type="button">
                    Beneficiaries
                  </button>
                </div>
                <For each={saved()}>
                  {(b) => (
                    <button class="ob__recent-row" type="button" onClick={() => choose(b)}>
                      <span class="ob__recent-main">
                        <p class="ob__recent-name">{b.account_name}</p>
                        <p class="ob__recent-sub">
                          {spacedAcct(b.account_number)} | {b.bank_name}
                        </p>
                      </span>
                      <BankLogo code={b.bank_code} />
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </Match>

          {/* ---- Select Bank ---- */}
          <Match when={step() === 'selectBank'}>
            <div>
              <input
                class="ob__search"
                placeholder="Enter search content"
                value={bankQuery()}
                onInput={(e) => setBankQuery(e.currentTarget.value)}
              />
              <Show when={!bankQuery()}>
                <div class="ob__popular">
                  <For each={banks().slice(0, 8)}>
                    {(b) => (
                      <button
                        class="ob__popular-cell"
                        type="button"
                        onClick={() => {
                          setBank(b);
                          setStep('home');
                        }}
                      >
                        <BankLogo code={b.bank_code} />
                        {b.name}
                      </button>
                    )}
                  </For>
                </div>
              </Show>
              <For each={grouped()}>
                {(group) => (
                  <>
                    <div class="ob__letter" id={`ob-letter-${group.letter}`}>
                      {group.letter}
                    </div>
                    <For each={group.banks}>
                      {(b) => (
                        <button
                          class="ob__bank-row"
                          type="button"
                          onClick={() => {
                            setBank(b);
                            setStep('home');
                          }}
                        >
                          <BankLogo code={b.bank_code} />
                          <span class="ob__bank-name">{b.name}</span>
                        </button>
                      )}
                    </For>
                  </>
                )}
              </For>
              <div class="ob__az">
                <For each={grouped().map((g) => g.letter)}>
                  {(letter) => (
                    <button type="button" onClick={() => scrollToLetter(letter)}>
                      {letter}
                    </button>
                  )}
                </For>
              </div>
            </div>
          </Match>

          {/* ---- Amount (IMG_1170): payee header, amount + magnitude tag +
                chips, Remark, Category. ---- */}
          <Match when={step() === 'amount'}>
            <Show when={payee()}>
              {(to) => (
                <div class="ob__payee">
                  <span class="ob__avatar">{initials(to().account_name)}</span>
                  <span class="ob__payee-names">
                    <p class="ob__payee-name">{to().account_name}</p>
                    <p class="ob__payee-bank">
                      {to().account_number} {to().bank_name}
                    </p>
                  </span>
                </div>
              )}
            </Show>
            <div class="ob__amount-card">
              <div class="ob__amount-head">
                <p class="ob__amount-label">Amount</p>
                <Show when={quote() && usdc() > 0}>
                  <span class="ob__fee-tip">
                    ≈ {ngn(quote()!.ngn)} · ₦{Math.round(quote()!.rate).toLocaleString()}/$1
                  </span>
                </Show>
              </div>
              <Show when={magnitude(usdc())}>
                <span class="ob__magnitude">{magnitude(usdc())}</span>
              </Show>
              <div class="ob__amount-input-wrap">
                <span class="ob__amount-prefix">USDC</span>
                <input
                  class="ob__amount-input"
                  inputmode="decimal"
                  placeholder={`0.00-${usdcAmount().toFixed(2)}`}
                  value={usdcInput()}
                  onInput={(e) => setUsdcInput(e.currentTarget.value.replace(/[^0-9.]/g, ''))}
                />
              </div>
              <div class="ob__chips">
                <For each={['5', '10', '25']}>
                  {(preset) => (
                    <button class="ob__chip" type="button" onClick={() => setUsdcInput(preset)}>
                      {preset} USDC
                    </button>
                  )}
                </For>
                <button
                  class="ob__chip"
                  type="button"
                  onClick={() => setUsdcInput(String(usdcAmount()))}
                >
                  Max
                </button>
              </div>
            </div>

            {/* Remark (IMG_1170) — a note for yourself; not sent on-chain. */}
            <div class="ob__field-card">
              <p class="ob__amount-label">Remark</p>
              <input
                class="ob__field-input"
                placeholder="What's this for?  (Optional)"
                maxlength="60"
                value={remark()}
                onInput={(e) => setRemark(e.currentTarget.value)}
              />
            </div>

            {/* Category (IMG_1170/1171) — OPay's private bookkeeping. */}
            <div class="ob__field-card">
              <button class="ob__cat-head" type="button" onClick={() => setCategoryOpen(true)}>
                <span>
                  <p class="ob__amount-label">Category</p>
                  <p class="ob__cat-hint">Only visible to you (optional)</p>
                </span>
                <span class="ob__cat-more">More ›</span>
              </button>
              <div class="ob__cat-row">
                <For each={CATEGORIES[0]!.items.slice(0, 4)}>
                  {(c) => (
                    <button
                      class={{ 'ob__cat-cell': true, 'ob__cat-cell--on': category() === c.label }}
                      type="button"
                      onClick={() => setCategory(category() === c.label ? '' : c.label)}
                    >
                      <span class="ob__cat-ic">
                        <PhIcon name={c.icon} size={20} />
                      </span>
                      {c.label}
                    </button>
                  )}
                </For>
              </div>
            </div>

            <Show when={overBalance()}>
              <p class="ob__tips">
                Reduce the amount to {usdcAmount().toFixed(2)} USDC — that's your balance.
              </p>
            </Show>
            <Show when={belowMin()}>
              <p class="ob__tips">
                The minimum withdrawal is ₦100 — about{' '}
                {(MIN_NGN / (quote()?.rate || 1)).toFixed(2)} USDC right now.
              </p>
            </Show>
            <Show when={message() && !cashierOpen()}>
              <p class="ob__error">{message()}</p>
            </Show>
            <button
              class="ob__confirm"
              type="button"
              disabled={!(usdc() > 0) || overBalance() || belowMin() || busy()}
              onClick={() => openCashier()}
            >
              Confirm
            </button>
          </Match>
        </Switch>

        {/* ---- "Transfer to" review (IMG_1169): a centered dialog, not a
              bottom sheet — the card floats mid-screen with the label tabs
              hanging off the dashed dividers. ---- */}
        <Show when={reviewOpen()}>
          <Portal>
            <div class="ob__scrim" onClick={() => setReviewOpen(false)}>
              <div class="ob__modal" onClick={(event) => event.stopPropagation()}>
                <button
                  class="ob__modal-x"
                  type="button"
                  aria-label="Close"
                  onClick={() => setReviewOpen(false)}
                >
                  ×
                </button>
                <p class="ob__review-title">Transfer to</p>
                <div class="ob__review-card">
                  <div class="ob__rev-sec">
                    <span class="ob__review-tab">Name</span>
                    <p class="ob__review-name">{payee()?.account_name.toUpperCase()}</p>
                  </div>
                  <div class="ob__rev-sec ob__rev-sec--dash">
                    <span class="ob__review-tab">Bank</span>
                    <p class="ob__review-bank">
                      <Show when={payee()}>
                        <BankLogo code={payee()!.bank_code} small />
                      </Show>
                      {payee()?.bank_name}
                    </p>
                  </div>
                  <div class="ob__rev-sec ob__rev-sec--dash">
                    <span class="ob__review-tab">Account No.</span>
                    <p class="ob__review-acct">{spacedAcct(payee()?.account_number ?? '')}</p>
                  </div>
                </div>
                <p class="ob__review-warn">
                  Kindly review the details before proceeding. Please note that successful
                  transfers cannot be reversed.
                </p>
                <div class="ob__review-actions">
                  <button class="ob__recheck" type="button" onClick={() => setReviewOpen(false)}>
                    Recheck
                  </button>
                  <button
                    class="ob__continue"
                    type="button"
                    onClick={() => {
                      setReviewOpen(false);
                      setStep('amount');
                    }}
                  >
                    Continue
                  </button>
                </div>
              </div>
            </div>
          </Portal>
        </Show>

        {/* ---- Select Category sheet (IMG_1171) ---- */}
        <Sheet open={categoryOpen()} onClose={() => setCategoryOpen(false)}>
          <div class="ob__catsheet">
            <p class="ob__review-title">Select Category</p>
            <For each={CATEGORIES}>
              {(group) => (
                <>
                  <p class="ob__cat-group">{group.group}</p>
                  <div class="ob__cat-grid">
                    <For each={group.items}>
                      {(c) => (
                        <button
                          class={{
                            'ob__cat-cell': true,
                            'ob__cat-cell--on': category() === c.label,
                          }}
                          type="button"
                          onClick={() => setCategory(category() === c.label ? '' : c.label)}
                        >
                          <span class="ob__cat-ic">
                            <PhIcon name={c.icon} size={20} />
                          </span>
                          {c.label}
                        </button>
                      )}
                    </For>
                  </div>
                </>
              )}
            </For>
            <button class="ob__confirm ob__confirm--sheet" type="button" onClick={() => setCategoryOpen(false)}>
              Confirm
            </button>
          </div>
        </Sheet>

        {/* ---- Cashier (IMG_1172): the review before the money ceremony;
              OPay's Face ID is our passkey. ---- */}
        <Sheet open={cashierOpen()} onClose={() => (busy() ? undefined : setCashierOpen(false))}>
          <div class="ob__cashier">
            <div class="ob__cashier-top">
              <span class="ob__cashier-hint">Secured by your passkey</span>
            </div>
            <p class="ob__cashier-amount">{usdc().toFixed(2)} USDC</p>
            {/* OPay's Face ID moment (IMG_1173): while the passkey ceremony
                runs, a progress ring takes over the sheet. */}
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
                <span class="ob__clabel">Bank</span>
                <span class="ob__cvalue ob__cvalue--bank">
                  <Show when={payee()}>
                    <BankLogo code={payee()!.bank_code} small />
                  </Show>
                  {payee()?.bank_name}
                </span>
              </div>
              <div class="ob__crow">
                <span class="ob__clabel">Account Number</span>
                <span class="ob__cvalue">{payee()?.account_number}</span>
              </div>
              <div class="ob__crow">
                <span class="ob__clabel">Name</span>
                <span class="ob__cvalue">{payee()?.account_name}</span>
              </div>
              <div class="ob__crow">
                <span class="ob__clabel">They receive</span>
                <span class="ob__cvalue">{prepared()
                    ? naira(prepared()!.order.amount_ngn)
                    : quote()
                      ? `≈ ${ngn(quote()!.ngn)}`
                      : '—'}</span>
              </div>
              <div class="ob__crow">
                <span class="ob__clabel">Rate</span>
                <span class="ob__cvalue">
                  {quote() ? `₦${Math.round(quote()!.rate).toLocaleString()}/$1` : '—'}
                </span>
              </div>
            </div>
            <p class="ob__pm-label">Payment Method</p>
            <div class="ob__pm-card">
              <div class="ob__pm-row">
                <span>Available Balance ({usdcAmount().toFixed(2)} USDC)</span>
                <span class="ob__pm-check">✓</span>
              </div>
              <div class="ob__pm-sub">
                <span>Hie Wallet · Stellar</span>
                <span>-{usdc().toFixed(2)} USDC</span>
              </div>
            </div>
            <Show when={message()}>
              <p class="ob__error" style={{ margin: '12px 0 0' }}>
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

        {/* ---- Spenda's outcome pop-up ---- */}
        <Sheet open={Boolean(outcome())} onClose={() => closeOutcome()}>
          <Show when={outcome()}>
            {(result) => (
              <div class="ob__outcome" role="status">
                <OutcomeMark kind={result().kind} />
                <p class="ob__outcome-title">{OUTCOME_TITLES[result().kind]}</p>
                <p class="ob__outcome-text">{outcomeText(result())}</p>
                <div class="ob__outcome-actions">
                  <Show
                    when={placedOrder(result())}
                    fallback={
                      <button class="ob__continue" type="button" onClick={() => closeOutcome()}>
                        OK
                      </button>
                    }
                  >
                    {(placed) => (
                      <>
                        <button
                          class="ob__recheck"
                          type="button"
                          onClick={() => leave(placed().id)}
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

const OUTCOME_TITLES: Record<Outcome['kind'], string> = {
  sent: 'Transfer sent',
  checking: 'Checking your transfer',
  failed: 'Transfer failed',
};

const placedOrder = (result: Outcome) => (result.kind === 'failed' ? undefined : result.order);

function outcomeText(result: Outcome): string {
  if (result.kind === 'failed') return `${result.reason} No money left your wallet.`;
  if (result.kind === 'checking') {
    return "The network hasn't answered yet. Don't send it again. The receipt will show what happened.";
  }
  return `${naira(result.order.amount_ngn)} is on its way to ${result.order.account_name}.`;
}

/** Tick, clock or cross, drawn stroke by stroke. */
function OutcomeMark(props: { kind: Outcome['kind'] }) {
  return (
    <svg class={`ob__mark ob__mark--${props.kind}`} viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="36" />
      <path
        d={
          props.kind === 'sent'
            ? 'M22 37.5 32 47 51 27'
            : props.kind === 'failed'
              ? 'M26 26 46 46M46 26 26 46'
              : 'M36 22v15l10 6'
        }
      />
    </svg>
  );
}

/** Bank mark: the real logo from our assets, generic icon as fallback. */
function BankLogo(props: { code: string; small?: boolean }) {
  const [failed, setFailed] = createSignal(false);
  return (
    <span class={{ 'ob__bank-ic': true, 'ob__bank-ic--sm': Boolean(props.small) }}>
      <Show when={!failed()} fallback={<PhIcon name="bank" size={props.small ? 14 : 18} />}>
        <img
          src={withBase(`/banks/${props.code}.png`)}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </Show>
    </span>
  );
}
