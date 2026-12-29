import { Title } from '@solidjs/meta';
import { For, Match, Show, Switch, createEffect, createSignal } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import { Portal } from '@solidjs/web';
import Sheet from '../../components/Sheet';
import { PhIcon, type IconName } from '../../components/home/icons';
import { kyc, setKycSheetOpen } from '../../lib/kyc';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { refreshActivity } from '../../lib/activity';
import { PasskeyCancelled, addDevicePasskey } from '../../lib/webauthn';
import { hasLocalPasskey } from '../../lib/passkeyDevice';
import PinSheet from '../../components/send/PinSheet';
import { pinStatus, refreshPinStatus, savePin } from '../../lib/pin';
import {
  OfframpApiError,
  authorizeOfframp,
  confirmOfframpWithPin,
  createBeneficiary,
  createOfframpOrder,
  listBanks,
  listBeneficiaries,
  quoteOfframp,
  type Bank,
  type Beneficiary,
  type OfframpOrder,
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
//   cashier    big amount · Bank/Account/Name/Amount/Fee rows ·
//              Payment Method card (balance, allocation line) · Pay
//              (OPay's Face ID moment = our passkey ceremony)
//   done       green check, credited-within note, action grid
type Step = 'home' | 'selectBank' | 'amount' | 'done';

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
  const [order, setOrder] = createSignal<OfframpOrder | undefined>(undefined);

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

  const [enrolling, setEnrolling] = createSignal(false);

  // Spenda's transaction PIN: the floor that works on any device.
  const [pinOpen, setPinOpen] = createSignal(false);
  const [pinMode, setPinMode] = createSignal<'setup' | 'enter'>('enter');
  const [pinError, setPinError] = createSignal('');
  const [pinBusy, setPinBusy] = createSignal(false);
  // A wrong PIN does not burn the authorization server-side, so retries
  // reuse the same one instead of re-authorizing.
  let pinAuthorizationId: string | undefined;

  async function openPinFlow() {
    if (busy() || pinBusy()) return;
    if (!pinStatus()) await refreshPinStatus();
    setPinMode(pinStatus()?.set ? 'enter' : 'setup');
    setPinError('');
    setPinOpen(true);
  }

  async function handlePin(pin: string) {
    if (pinBusy()) return;
    setPinBusy(true);
    setPinError('');
    try {
      if (pinMode() === 'setup') {
        const problem = await savePin(pin);
        if (problem) {
          setPinError(problem);
          return;
        }
        setPinMode('enter');
      }
      await payWithPin(pin);
    } finally {
      setPinBusy(false);
    }
  }

  async function payWithPin(pin: string) {
    const to = payee();
    if (!to) return;
    if (kyc() && !kyc()?.verified) {
      setPinOpen(false);
      setCashierOpen(false);
      setKycSheetOpen(true);
      return;
    }
    try {
      if (!pinAuthorizationId) {
        const authorized = await authorizeOfframp({
          amountStablecoin: usdc(),
          beneficiaryId: to.id,
          idempotencyKey: crypto.randomUUID(),
        });
        pinAuthorizationId = authorized.authorization_id;
      }
      const created = await confirmOfframpWithPin(pinAuthorizationId, pin);
      pinAuthorizationId = undefined;
      setOrder(created);
      setPinOpen(false);
      setCashierOpen(false);
      setStep('done');
      void refreshBalance();
      void refreshActivity();
    } catch (error) {
      if (error instanceof OfframpApiError) {
        if (error.code === 'incorrect_pin') {
          const left = Number(error.detail);
          setPinError(
            Number.isFinite(left) && left > 0
              ? `Incorrect PIN. Try again — ${left} attempts left.`
              : 'Incorrect PIN. Try again.',
          );
          return;
        }
        if (error.code === 'payment_auth_invalid') pinAuthorizationId = undefined;
        if (error.message === 'kyc') {
          setPinOpen(false);
          setCashierOpen(false);
          setKycSheetOpen(true);
          return;
        }
      }
      setPinOpen(false);
      setMessage(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    }
  }

  /** Enroll a passkey on this device so Face ID fires locally. */
  async function enrollThisDevice() {
    if (enrolling()) return;
    setEnrolling(true);
    setMessage('');
    try {
      await addDevicePasskey();
      setMessage('This phone is set up — tap Pay and scan your face.');
    } catch (error) {
      if (error instanceof PasskeyCancelled) {
        setMessage('Setup cancelled — nothing changed.');
      } else {
        setMessage(error instanceof Error ? error.message : 'Passkey setup failed.');
      }
    } finally {
      setEnrolling(false);
    }
  }

  async function pay() {
    const to = payee();
    if (!to || busy()) return;
    if (kyc() && !kyc()?.verified) {
      setCashierOpen(false);
      setKycSheetOpen(true);
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const created = await createOfframpOrder({
        amountStablecoin: usdc(),
        beneficiaryId: to.id,
        idempotencyKey: crypto.randomUUID(),
      });
      setOrder(created);
      setCashierOpen(false);
      setStep('done');
      void refreshBalance();
      void refreshActivity();
    } catch (error) {
      if (error instanceof PasskeyCancelled) {
        setMessage('Confirmation cancelled — nothing was sent.');
      } else {
        const text = error instanceof Error ? error.message : 'Something went wrong. Try again.';
        if (text === 'kyc') {
          setCashierOpen(false);
          setKycSheetOpen(true);
        } else {
          setMessage(text);
        }
      }
    } finally {
      setBusy(false);
    }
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
            <Show when={message()}>
              <p class="ob__error">{message()}</p>
            </Show>
            <button
              class="ob__confirm"
              type="button"
              disabled={!(usdc() > 0) || overBalance() || belowMin() || busy()}
              onClick={() => setCashierOpen(true)}
            >
              Confirm
            </button>
          </Match>

          {/* ---- Done (IMG_1174) ---- */}
          <Match when={step() === 'done'}>
            <div class="ob__success">
              <a class="ob__history ob__success-done" href={withBase('/')}>
                Done
              </a>
              <span class="ob__done-check ob__done-check--big">✓</span>
              <p class="ob__done-title">Withdrawal placed</p>
              <p class="ob__success-amount">{order()?.amount_stablecoin} USDC</p>
              <div class="ob__success-note">
                {order()?.account_name} · {order()?.bank_name} receives ≈{' '}
                {order()?.amount_ngn ? ngn(Number(order()!.amount_ngn)) : 'the naira'} once the
                wallet payment settles, subject to confirmation by the bank.
              </div>
              <div class="ob__success-grid">
                <button
                  class="ob__success-action"
                  type="button"
                  onClick={() => navigate(withBase('/activity'))}
                >
                  <span class="ob__success-ic">
                    <PhIcon name="receipt" size={18} />
                  </span>
                  View Details
                </button>
                <button
                  class="ob__success-action"
                  type="button"
                  onClick={() => navigate(withBase('/'))}
                >
                  <span class="ob__success-ic">
                    <PhIcon name="plus" size={18} />
                  </span>
                  Add Money
                </button>
              </div>
            </div>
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
              <button
                class="ob__pin-link"
                type="button"
                disabled={busy()}
                onClick={() => void openPinFlow()}
              >
                Use Payment PIN
              </button>
            </div>
            <p class="ob__cashier-amount">{usdc().toFixed(2)} USDC</p>
            {/* OPay's Face ID moment (IMG_1173): while the passkey ceremony
                runs, a progress ring takes over the sheet. */}
            <Show when={busy()}>
              <div class="ob__authwait">
                <span class="ob__authwait-ring" />
                <p class="ob__authwait-text">Confirm with your passkey…</p>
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
                <span class="ob__cvalue">{quote() ? `≈ ${ngn(quote()!.ngn)}` : '—'}</span>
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
              disabled={busy() || !payee()}
              onClick={() => void pay()}
            >
              {busy() ? 'Waiting for passkey…' : 'Pay'}
            </button>
            {/* Ult's new-device step, in the cashier: only while this
                device holds no passkey (otherwise Face ID already fires). */}
            <Show when={!hasLocalPasskey()}>
              <button
                class="ob__addkey"
                type="button"
                disabled={busy() || enrolling()}
                onClick={() => void enrollThisDevice()}
              >
                {enrolling() ? 'Waiting for Face ID…' : 'Pay with Face ID — add a passkey to this phone'}
              </button>
            </Show>
          </div>
        </Sheet>

        {/* Spenda's PIN pad: create -> confirm on first use, then
            "Enter PIN to confirm" on every payment. */}
        <PinSheet
          open={pinOpen()}
          mode={pinMode()}
          busy={pinBusy()}
          error={pinError()}
          onClose={() => setPinOpen(false)}
          onPin={(pin) => void handlePin(pin)}
        />
      </div>
    </main>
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
