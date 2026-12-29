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
import './bank.css';

// Transfer to Bank Account — OPay's flow as full pages, one route with
// swapped steps (their activity_money_transfer fragment container):
// recipient home (account number first, recents below) -> Select Bank
// (search + popular grid + lettered list + A-Z bar) -> amount (payee
// header, amount card, fee tip) -> done. The PIN cashier step is our
// passkey ceremony; verification is Spenda's: the typed account resolves
// to its bank-verified name before anything moves.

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

export default function TransferToBank() {
  const navigate = useNavigate();
  const [step, setStep] = createSignal<Step>('home');
  const [message, setMessage] = createSignal('');
  const [busy, setBusy] = createSignal(false);

  const [saved, setSaved] = createSignal<Beneficiary[] | undefined>(undefined);
  const [banks, setBanks] = createSignal<Bank[]>([]);
  const [acct, setAcct] = createSignal('');
  const [bankQuery, setBankQuery] = createSignal('');
  const [resolving, setResolving] = createSignal<string | null>(null);
  const [payee, setPayee] = createSignal<Beneficiary | undefined>(undefined);

  const [usdcInput, setUsdcInput] = createSignal('');
  const [quote, setQuote] = createSignal<{ ngn: number; rate: number } | undefined>(undefined);
  const [order, setOrder] = createSignal<OfframpOrder | undefined>(undefined);

  const usdc = () => Number(usdcInput()) || 0;
  const overBalance = () => usdc() > usdcAmount() + 1e-9;

  if (typeof window !== 'undefined') {
    void refreshBalance();
    void listBeneficiaries().then(setSaved, () => setSaved([]));
    void listBanks().then(setBanks, () => {});
  }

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

  /** Lettered sections for the Select Bank list (bank_item_bank_choose). */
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

  /** Bank picked: resolve the typed account to its bank-verified name. */
  function pickBank(b: Bank) {
    if (resolving()) return;
    setResolving(b.bank_code);
    setMessage('');
    createBeneficiary(b.bank_code, acct()).then(
      (created) => {
        setResolving(null);
        setSaved((list) => [created, ...(list ?? []).filter((x) => x.id !== created.id)]);
        choose(created);
      },
      (error: unknown) => {
        setResolving(null);
        setMessage(error instanceof Error ? error.message : 'Could not confirm that account.');
      },
    );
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
    if (step() === 'selectBank') setStep('home');
    else if (step() === 'amount') setStep('home');
    else navigate(withBase('/send'));
  }

  const scrollToLetter = (letter: string) => {
    document.getElementById(`ob-letter-${letter}`)?.scrollIntoView({ block: 'start' });
  };

  return (
    <main class="ob">
      <Title>Transfer to Bank · Hie</Title>
      <div class="ob__inner">
        {/* OpayActionBar */}
        <header class="ob__bar">
          <button class="ob__back" type="button" onClick={() => back()} aria-label="Back">
            ←
          </button>
          <h1 class="ob__bar-title">
            {step() === 'selectBank' ? 'Select Bank' : 'Transfer to Bank Account'}
          </h1>
        </header>

        <Switch>
          {/* ---- Recipient home: account number first, recents below. ---- */}
          <Match when={step() === 'home'}>
            <div class="ob__card">
              <p class="ob__label">Recipient Account</p>
              <input
                class="ob__acct-input"
                inputmode="numeric"
                maxlength="10"
                placeholder="Enter 10 digits Account Number"
                value={acct()}
                onInput={(e) => setAcct(e.currentTarget.value.replace(/\D/g, '').slice(0, 10))}
              />
              <button
                class="ob__btn"
                type="button"
                disabled={acct().length !== 10}
                onClick={() => setStep('selectBank')}
              >
                Next
              </button>
            </div>
            <Show when={message()}>
              <p class="ob__error">{message()}</p>
            </Show>
            <Show when={(saved()?.length ?? 0) > 0}>
              <div class="ob__recents">
                <span class="ob__tab">Recents</span>
                <For each={saved()}>
                  {(b) => (
                    <button class="ob__recent-row" type="button" onClick={() => choose(b)}>
                      <span class="ob__avatar" style={{ width: '40px', height: '40px' }}>
                        {initials(b.account_name)}
                      </span>
                      <span class="ob__payee-names">
                        <p class="ob__payee-name">{b.account_name}</p>
                        <p class="ob__payee-bank">
                          {b.bank_name} ····{b.account_number.slice(-4)}
                        </p>
                      </span>
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </Match>

          {/* ---- Select Bank: search + popular grid + lettered list + A-Z. ---- */}
          <Match when={step() === 'selectBank'}>
            <div class="ob__bank-page">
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
                      <button class="ob__popular-cell" type="button" onClick={() => pickBank(b)}>
                        <span class="ob__bank-ic">
                          <PhIcon name="bank" size={18} />
                        </span>
                        {b.name}
                      </button>
                    )}
                  </For>
                </div>
              </Show>
              <Show when={resolving()}>
                <p class="ob__hint">Confirming account name…</p>
              </Show>
              <Show when={message()}>
                <p class="ob__error">{message()}</p>
              </Show>
              <For each={grouped()}>
                {(group) => (
                  <>
                    <div class="ob__letter" id={`ob-letter-${group.letter}`}>
                      {group.letter}
                    </div>
                    <For each={group.banks}>
                      {(b) => (
                        <button class="ob__bank-row" type="button" onClick={() => pickBank(b)}>
                          <span class="ob__bank-ic">
                            <PhIcon name="bank" size={18} />
                          </span>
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
                      {to().bank_name} ····{to().account_number.slice(-4)}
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
