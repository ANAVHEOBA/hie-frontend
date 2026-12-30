import { Title } from '@solidjs/meta';
import { For, Match, Show, Switch, createEffect, createSignal, onSettled } from 'solid-js';
import { useNavigate, useSearchParams } from '@solidjs/router';
import Avatar from '../../components/Avatar';
import Sheet from '../../components/Sheet';
import { PhIcon } from '../../components/home/icons';
import ScanSheet from '../../components/send/ScanSheet';
import {
  CATEGORIES,
  CategorySheet,
  OutcomeMark,
  magnitude,
} from '../../components/send/parts';
import { refreshActivity } from '../../lib/activity';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { withBase } from '../../lib/base';
import { quoteOfframp } from '../../lib/offramp';
import {
  TransferApiError,
  findPerson,
  listPeople,
  prepareTransfer,
  readTag,
  getTransfer,
  sendTransfer,
  type Contact,
  type Person,
  type PreparedTransfer,
  type TagTransfer,
} from '../../lib/transfers';
import { PasskeyCancelled, signChallenge } from '../../lib/webauthn';
import './bank.css';
import './tag.css';

// Transfer To Hie Tag — OPay's "Transfer To OPay Account", screen for screen
// (opayflowusername/IMG_1181-1185), on Hie's tokens:
//
//   1181  recipient  free banner · boxed input + QR · Suggested Recipient ·
//                    Recents / Connections with search
//   1182  results    drop over the page as you type, the match highlighted
//   1183  amount     payee header · "No Transaction Fees" tab · chips ·
//                    Remark · Category · their own number pad with Confirm
//   1184  Reminder   Transaction Details · Recheck / Continue
//   1185  cashier    amount · rows · Payment Method · Pay
//
// Left out: "Use Payment PIN" (only the passkey can sign for the wallet) and
// the Business badge (Hie has no business accounts).

/** Prepared payments are good for 10 minutes; start again a little before. */
const PREPARED_FOR_MS = 8 * 60_000;
const LOOKUP_DELAY_MS = 300;
const MIN_USDC = 0.01;
const RECENTS = 10;
const CHIPS = ['1', '5', '10', '25'];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];
/** The four OPay puts on the page itself. */
const TOP_CATEGORIES = ['Food & Dining', 'Groceries', 'Bills & Utilities', 'Family & Friends'].map(
  (label) => CATEGORIES.flatMap((group) => group.items).find((item) => item.label === label)!,
);

type Outcome =
  | { kind: 'sending' | 'sent' | 'checking'; transfer: TagTransfer }
  | { kind: 'failed'; reason: string };

const OUTCOME_TITLES: Record<Outcome['kind'], string> = {
  sending: 'Sending your money',
  sent: 'Transfer successful',
  checking: 'Checking your transfer',
  failed: 'Transfer failed',
};

/** Digits and one point, at most two decimals: what a person means by money. */
function cleanAmount(text: string): string {
  const [whole = '', ...rest] = text.replace(/[^0-9.]/g, '').split('.');
  const digits = whole.replace(/^0+(?=\d)/, '').slice(0, 7);
  return rest.length > 0 ? `${digits || '0'}.${rest.join('').slice(0, 2)}` : digits;
}

export default function TransferToTag() {
  const navigate = useNavigate();
  const [query, setQuery] = useSearchParams();

  const [step, setStep] = createSignal<'home' | 'amount'>('home');
  const [people, setPeople] = createSignal<Contact[]>([]);
  const [tab, setTab] = createSignal<'recents' | 'connections'>('recents');
  const [filtering, setFiltering] = createSignal(false);
  const [filter, setFilter] = createSignal('');
  const [scanOpen, setScanOpen] = createSignal(false);

  const [typed, setTyped] = createSignal('');
  const [found, setFound] = createSignal<Person | undefined>(undefined);
  const [looking, setLooking] = createSignal(false);
  const [lookupNote, setLookupNote] = createSignal('');

  const [payee, setPayee] = createSignal<Person | undefined>(undefined);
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
    void listPeople().then(setPeople, () => {});
    // Only for the "≈ ₦" hint, so a failure just hides it.
    void quoteOfframp(1).then(
      (quote) => setRate(quote.rate),
      () => {},
    );
    const to = readTag(String(query.to ?? ''));
    if (to) setTyped(to);
    if (query.scan) setScanOpen(true);
    if (query.to || query.scan) setQuery({ to: undefined, scan: undefined }, { replace: true });
  });

  /* ---- finding people ---- */

  const known = () => {
    const text = typed().trim().replace(/^@/, '').toLowerCase();
    if (!text) return [];
    return people().filter((person) => person.tag.toLowerCase().includes(text));
  };
  /** People you know first, then whoever owns exactly this tag. */
  const results = (): Person[] => {
    const exact = found();
    const mine = known().slice(0, 5);
    return !exact || mine.some((person) => person.tag === exact.tag) ? mine : [...mine, exact];
  };

  createEffect(
    () => typed(),
    (text) => {
      setFound(undefined);
      setLookupNote('');
      const tag = readTag(text);
      setLooking(Boolean(tag));
      if (!tag) return;
      let stale = false;
      const timer = setTimeout(() => {
        findPerson(tag).then(
          (person) => {
            if (stale) return;
            setLooking(false);
            setFound(person);
            if (!person) setLookupNote('Nobody has that Hie tag.');
          },
          (error: unknown) => {
            if (stale) return;
            setLooking(false);
            setLookupNote(
              error instanceof TransferApiError ? error.message : "Couldn't search. Try again.",
            );
          },
        );
      }, LOOKUP_DELAY_MS);
      return () => {
        stale = true;
        clearTimeout(timer);
      };
    },
  );

  const suggested = () =>
    people()
      .filter((person) => person.sent_count > 0)
      .toSorted((a, b) => b.sent_count - a.sent_count)[0];

  const listed = () => {
    const text = filter().trim().replace(/^@/, '').toLowerCase();
    const matches = people().filter((person) => person.tag.toLowerCase().includes(text));
    return tab() === 'recents'
      ? matches.slice(0, RECENTS)
      : matches.toSorted((a, b) => a.tag.localeCompare(b.tag));
  };

  function choose(person: Person) {
    setPayee(person);
    setMessage('');
    setPrepared(undefined);
    setPadOpen(touch());
    setStep('amount');
    window.scrollTo(0, 0);
  }

  function back() {
    setMessage('');
    if (step() === 'amount') setStep('home');
    else navigate(withBase('/send'));
  }

  /* ---- paying ---- */

  function press(key: string) {
    setAmount(cleanAmount(key === 'back' ? amount().slice(0, -1) : amount() + key));
  }

  const paymentKey = () => JSON.stringify([payee()?.tag, amount(), remark(), category()]);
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
        tag: to.tag,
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
      const transfer = await sendTransfer(ready.transfer, credential);
      finish({ kind: transfer.state === 'sent' ? 'sent' : 'checking', transfer });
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
        if (seen?.state === 'sent') {
          setOutcome({ kind: 'sent', transfer: seen });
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
    <main class={{ ob: true, tg: true, 'tg--pad': step() === 'amount' && padOpen() }}>
      <Title>Transfer to Hie Tag · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <button class="ob__back" type="button" onClick={() => back()} aria-label="Back">
            ‹
          </button>
          <h1 class="ob__bar-title">Transfer To Hie Tag</h1>
          <a class="ob__history" href={withBase('/activity')}>
            History
          </a>
        </header>

        <Switch>
          {/* ---- Recipient (IMG_1181/1182) ---- */}
          <Match when={step() === 'home'}>
            <p class="tg__banner">
              <span class="tg__banner-ic">$</span>
              Instant, Zero Issues, Free
            </p>

            <section class="tg__card tg__card--find">
              <p class="tg__heading">Recipient Account</p>
              <div class="tg__find">
                <div class="tg__box">
                  <input
                    class="tg__input"
                    aria-label="Hie tag"
                    placeholder="Enter Hie tag"
                    autocapitalize="none"
                    autocomplete="off"
                    autocorrect="off"
                    spellcheck="false"
                    maxlength="40"
                    value={typed()}
                    onInput={(event) => setTyped(event.currentTarget.value)}
                  />
                  <Show when={typed()}>
                    <button
                      class="ob__clear tg__clear"
                      type="button"
                      aria-label="Clear"
                      onClick={() => setTyped('')}
                    >
                      ×
                    </button>
                  </Show>
                </div>
                <Show when={!typed()}>
                  <button
                    class="tg__qr"
                    type="button"
                    aria-label="Scan or show a code"
                    onClick={() => setScanOpen(true)}
                  >
                    <QrIcon />
                  </button>
                </Show>
              </div>
              <Show when={typed()}>
                <div class="tg__results">
                  <For each={results()}>
                    {(person) => (
                      <button class="tg__result" type="button" onClick={() => choose(person)}>
                        <Avatar name={person.tag} seed={person.tag} size={44} />
                        <span class="tg__who">
                          <span class="tg__name">
                            <Marked text={`@${person.tag}`} find={typed()} />
                          </span>
                          <span class="tg__tag">Hie user</span>
                        </span>
                      </button>
                    )}
                  </For>
                  <Show when={results().length === 0}>
                    <p class="tg__results-note" role="status">
                      {looking()
                        ? 'Searching…'
                        : lookupNote() || 'Type the full Hie tag, like @bola.'}
                    </p>
                  </Show>
                </div>
              </Show>
            </section>

            <Show when={suggested()}>
              {(person) => (
                <section class="tg__card">
                  <p class="tg__heading">Suggested Recipient</p>
                  <button class="tg__suggested" type="button" onClick={() => choose(person())}>
                    <Avatar name={person().tag} seed={person().tag} size={44} />
                    <span class="tg__who">
                      <span class="tg__name">@{person().tag}</span>
                      <span class="tg__tag">Hie user</span>
                    </span>
                  </button>
                </section>
              )}
            </Show>

            <section class="tg__card tg__card--list">
              <div class="tg__tabs">
                <button
                  class={{ tg__tab: true, 'tg__tab--on': tab() === 'recents' }}
                  type="button"
                  onClick={() => setTab('recents')}
                >
                  Recents
                </button>
                <button
                  class={{ tg__tab: true, 'tg__tab--on': tab() === 'connections' }}
                  type="button"
                  onClick={() => setTab('connections')}
                >
                  Connections
                </button>
                <button
                  class="tg__search-btn"
                  type="button"
                  aria-label="Search this list"
                  aria-expanded={filtering() ? "true" : "false"}
                  onClick={() => {
                    setFilter('');
                    setFiltering(!filtering());
                  }}
                >
                  <SearchIcon />
                </button>
              </div>
              <Show when={filtering()}>
                <input
                  class="ob__search tg__filter"
                  aria-label="Search this list"
                  placeholder="Enter search content"
                  value={filter()}
                  onInput={(event) => setFilter(event.currentTarget.value)}
                />
              </Show>
              <For each={listed()}>
                {(person) => (
                  <button class="tg__row" type="button" onClick={() => choose(person)}>
                    <Avatar name={person.tag} seed={person.tag} size={40} />
                    <span class="tg__who">
                      <span class="tg__name">@{person.tag}</span>
                      <span class="tg__tag">Hie user</span>
                    </span>
                  </button>
                )}
              </For>
              <Show when={listed().length === 0}>
                <p class="tg__empty">
                  {filter() ? 'No one matches that.' : 'People you pay will show up here.'}
                </p>
              </Show>
            </section>
          </Match>

          {/* ---- Amount (IMG_1183) ---- */}
          <Match when={step() === 'amount'}>
            <Show when={payee()}>
              {(to) => (
                <div class="ob__payee">
                  <Avatar name={to().tag} seed={to().tag} size={56} />
                  <span class="ob__payee-names">
                    <p class="ob__payee-name">@{to().tag}</p>
                    <p class="ob__payee-bank">Hie user</p>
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
                placeholder="What's this for?  (Optional)"
                maxlength="60"
                value={remark()}
                onFocus={() => setPadOpen(false)}
                onInput={(event) => setRemark(event.currentTarget.value)}
              />
            </div>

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
          </Match>
        </Switch>

        <ScanSheet
          open={scanOpen()}
          onClose={() => setScanOpen(false)}
          onTag={(tag) => {
            setScanOpen(false);
            setStep('home');
            setTyped(tag);
          }}
        />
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
                <span class="ob__clabel">Hie Tag</span>
                <span class="ob__cvalue">@{payee()?.tag}</span>
              </div>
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
                <span class="ob__clabel">Hie Tag</span>
                <span class="ob__cvalue ob__cvalue--bank">
                  <Avatar name={payee()?.tag} seed={payee()?.tag} size={24} />@{payee()?.tag}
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

const markOf = (kind: Outcome['kind']) => (kind === 'sending' ? 'checking' : kind);

const placed = (result: Outcome) => (result.kind === 'failed' ? undefined : result.transfer);

function outcomeText(result: Outcome): string {
  if (result.kind === 'failed') return `${result.reason} No money left your wallet.`;
  if (result.kind === 'sending') {
    return `${Number(result.transfer.amount_usdc).toFixed(2)} USDC is on its way to @${result.transfer.tag}. It usually takes 5 to 10 seconds. You can leave this page.`;
  }
  if (result.kind === 'checking') {
    return "The network hasn't answered yet. Don't send it again. The receipt will show what happened.";
  }
  return `@${result.transfer.tag} has received ${Number(result.transfer.amount_usdc).toFixed(2)} USDC.`;
}

/** OPay colours the part of a result that matches what you typed. */
function Marked(props: { text: string; find: string }) {
  const parts = () => {
    const find = props.find.trim().replace(/^@/, '').toLowerCase();
    const at = find ? props.text.toLowerCase().indexOf(find) : -1;
    return at < 0
      ? { before: props.text, hit: '', after: '' }
      : {
          before: props.text.slice(0, at),
          hit: props.text.slice(at, at + find.length),
          after: props.text.slice(at + find.length),
        };
  };
  return (
    <>
      {parts().before}
      <mark class="tg__mark">{parts().hit}</mark>
      {parts().after}
    </>
  );
}

const QrIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" class="tg__line" aria-hidden="true">
    <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7.5 7.5h3v3h-3zM13.5 7.5h3v3h-3zM7.5 13.5h3v3h-3zM13.5 13.5h1M16.5 13.5v3h-3" />
  </svg>
);

const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" class="tg__line" aria-hidden="true">
    <path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13ZM15.5 15.5 20 20" />
  </svg>
);

const DeleteIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" class="tg__line" aria-hidden="true">
    <path d="M8 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8l-6-7 6-7ZM11 9.5l5 5M16 9.5l-5 5" />
  </svg>
);
