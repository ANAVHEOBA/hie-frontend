import { Title } from '@solidjs/meta';
import { For, Match, Show, Switch, createEffect, createSignal } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import { PhIcon } from '../../components/home/icons';
import { kyc, setKycSheetOpen } from '../../lib/kyc';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { refreshActivity } from '../../lib/activity';
import { PasskeyCancelled } from '../../lib/webauthn';
import {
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

// Transfer to Bank Account — OPay's live flow (layouts + the real screen),
// on Hie's dark/ash tokens. One route, swapped steps (their fragment
// container). The recipient form is OPay's exact anatomy: account number
// + "Select Bank ›" in one card; when both are set the typed account
// syncs against the bank in the background (our backend resolves it
// through Linq and returns the bank-verified name — Spenda's
// verify-beneficiary), the name prints under the form in green, and only
// then does Next arm. Recents ride below under the mint tab indicator.
// The PIN cashier step is our passkey ceremony.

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

/** Bank mark: the real logo from our assets, generic icon as fallback. */
function BankLogo(props: { code: string }) {
  const [failed, setFailed] = createSignal(false);
  return (
    <span class="ob__bank-ic">
      <Show when={!failed()} fallback={<PhIcon name="bank" size={18} />}>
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

  const [usdcInput, setUsdcInput] = createSignal('');
  const [quote, setQuote] = createSignal<{ ngn: number; rate: number } | undefined>(undefined);
  const [order, setOrder] = createSignal<OfframpOrder | undefined>(undefined);

  const usdc = () => Number(usdcInput()) || 0;
  const overBalance = () => usdc() > usdcAmount() + 1e-9;

  /** NUBAN check-digit candidates for the typed number (OPay's guess). */
  const candidates = () => likelyBanks(acct(), banks());

  if (typeof window !== 'undefined') {
    void refreshBalance();
    void listBeneficiaries().then(setSaved, () => setSaved([]));
    void listBanks().then(setBanks, () => {});
  }

  // The sync: the moment the form holds a bank + 10 digits, look the
  // account up (OPay fires the lookup in the background; our backend call
  // is POST /offramp/beneficiaries, which resolves through Linq and saves
  // the destination). Sequence-guarded so edits can't land a stale name.
  let resolveSeq = 0;
  createEffect(
    () =>
      step() === 'home' && bank() && acct().length === 10
        ? `${bank()!.bank_code}:${acct()}`
        : '',
    (key) => {
      const seq = ++resolveSeq;
      setPayee(undefined);
      setMessage('');
      if (!key) {
        setResolving(false);
        return;
      }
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

  // Live sell-side quote while typing (shown in OPay's fee_tip slot).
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

  /** Lettered sections for the Select Bank list. */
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
    setMessage('');
    setStep('amount');
  }

  async function confirm() {
    const to = payee();
    if (!to || busy()) return;
    if (!(usdc() > 0)) {
      setMessage('Enter an amount above zero.');
      return;
    }
    if (overBalance()) {
      setMessage(`Reduce the amount to ${usdcAmount().toFixed(2)} USDC.`);
      return;
    }
    if (kyc() && !kyc()?.verified) {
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
      setStep('done');
      void refreshBalance();
      void refreshActivity();
    } catch (error) {
      if (error instanceof PasskeyCancelled) {
        setMessage('Confirmation cancelled — nothing was sent.');
      } else {
        const text = error instanceof Error ? error.message : 'Something went wrong. Try again.';
        if (text === 'kyc') setKycSheetOpen(true);
        else setMessage(text);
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
        {/* OpayActionBar: back ‹ · centered title · History */}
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
          {/* ---- Recipient home: account + Select Bank in one card,
                name syncs in under the form, then Next arms. ---- */}
          <Match when={step() === 'home'}>
            <div class="ob__card">
              <p class="ob__label">Recipient Account</p>
              <input
                class="ob__acct-input"
                inputmode="numeric"
                maxlength="10"
                placeholder="Enter 10 digits Account Number"
                value={acct()}
                onInput={(e) => {
                  const digits = e.currentTarget.value.replace(/\D/g, '').slice(0, 10);
                  setAcct(digits);
                  // A new number invalidates the old pick: keep the chosen
                  // bank only while the check digit still allows it (the
                  // stale pick is why a second account never resolved).
                  const likely = likelyBanks(digits, banks());
                  if (bank() && digits.length === 10 && !likely.some((b) => b.bank_code === bank()!.bank_code)) {
                    setBank(undefined);
                  }
                  // OPay's moves at the 10th digit: one candidate picks
                  // itself; none at all opens the full picker.
                  if (digits.length === 10 && !bank()) {
                    if (likely.length === 1) setBank(likely[0]);
                    else if (likely.length === 0) setStep('selectBank');
                  }
                }}
              />
              <button
                class={{ 'ob__bank-select': true, 'ob__bank-select--set': Boolean(bank()) }}
                type="button"
                onClick={() => setStep('selectBank')}
              >
                {bank()?.name ?? 'Select Bank'}
                <span class="ob__chev">›</span>
              </button>
              {/* reco_bank_list: the check-digit candidates ride under the
                  form; tap one and the name enquiry fires. */}
              <Show when={acct().length === 10 && !bank() && candidates().length > 1}>
                <div class="ob__reco">
                  <p class="ob__reco-cap">Likely banks for this number</p>
                  <For each={candidates()}>
                    {(b) => (
                      <button class="ob__reco-row" type="button" onClick={() => setBank(b)}>
                        <BankLogo code={b.bank_code} />
                        <span class="ob__bank-name">{b.name}</span>
                      </button>
                    )}
                  </For>
                </div>
              </Show>
              <Show when={resolving()}>
                <p class="ob__resolving">Confirming account name…</p>
              </Show>
              <Show when={payee()}>
                {(to) => <p class="ob__resolved">{to().account_name}</p>}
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
                onClick={() => setStep('amount')}
              >
                Next
              </button>
            </div>

            {/* Recents / Connections tabs (content_bg + TabLayout) */}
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

          {/* ---- Select Bank: search + popular grid + lettered list + A-Z. ---- */}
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

          {/* ---- Amount: payee header + amount card + confirm. ---- */}
          <Match when={step() === 'amount'}>
            <Show when={payee()}>
              {(to) => (
                <div class="ob__payee">
                  <span class="ob__avatar">{initials(to().account_name)}</span>
                  <span class="ob__payee-names">
                    <p class="ob__payee-name">{to().account_name}</p>
                    <p class="ob__payee-bank">
                      {spacedAcct(to().account_number)} | {to().bank_name}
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
                <button class="ob__chip" type="button" onClick={() => setUsdcInput('5')}>
                  5
                </button>
                <button class="ob__chip" type="button" onClick={() => setUsdcInput('10')}>
                  10
                </button>
                <button class="ob__chip" type="button" onClick={() => setUsdcInput('25')}>
                  25
                </button>
                <button
                  class="ob__chip"
                  type="button"
                  onClick={() => setUsdcInput(String(usdcAmount()))}
                >
                  Max
                </button>
              </div>
            </div>
            <Show when={overBalance()}>
              <p class="ob__tips">
                Reduce the amount to {usdcAmount().toFixed(2)} USDC — that's your balance.
              </p>
            </Show>
            <Show when={message()}>
              <p class="ob__error">{message()}</p>
            </Show>
            <button
              class="ob__confirm"
              type="button"
              disabled={!(usdc() > 0) || overBalance() || busy()}
              onClick={() => void confirm()}
            >
              {busy() ? 'Waiting for passkey…' : 'Confirm'}
            </button>
          </Match>

          {/* ---- Done. ---- */}
          <Match when={step() === 'done'}>
            <div class="ob__done">
              <span class="ob__done-check">✓</span>
              <p class="ob__done-title">Withdrawal placed</p>
              <p class="ob__done-sub">
                {order()?.amount_stablecoin} USDC → {order()?.account_name} · {order()?.bank_name}
                . The payment from your wallet completes it — track it in Activity.
              </p>
              <button class="ob__btn" type="button" onClick={() => navigate(withBase('/'))}>
                Done
              </button>
            </div>
          </Match>
        </Switch>
      </div>
    </main>
  );
}
