import { For, Match, Show, Switch, createEffect, createSignal } from 'solid-js';
import Sheet from '../Sheet';
import { PhIcon } from '../home/icons';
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
import './cashout.css';

// Cash out to a Nigerian bank. Flow is the OPay/Spenda merger:
// recipient first (saved beneficiaries, or new account auto-resolved to its
// bank-verified name at 10 digits), then amount with the payee pinned on top
// and the naira quote + balance guard inline, then Spenda's confirm card,
// authorized with a passkey bound to this exact order (their pinAttestation).

type Step = 'to' | 'bank' | 'amount' | 'confirm' | 'done';

const ngn = (value: number) =>
  `₦${value.toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

export default function CashOutSheet(props: { open: boolean; onClose: () => void }) {
  const [step, setStep] = createSignal<Step>('to');
  const [message, setMessage] = createSignal('');
  const [busy, setBusy] = createSignal(false);

  // Recipient
  const [saved, setSaved] = createSignal<Beneficiary[] | undefined>(undefined);
  const [payee, setPayee] = createSignal<Beneficiary | undefined>(undefined);

  // New account
  const [banks, setBanks] = createSignal<Bank[]>([]);
  const [bankQuery, setBankQuery] = createSignal('');
  const [bank, setBank] = createSignal<Bank | undefined>(undefined);
  const [acct, setAcct] = createSignal('');
  const [resolving, setResolving] = createSignal(false);

  // Amount
  const [usdcInput, setUsdcInput] = createSignal('');
  const [quote, setQuote] = createSignal<{ ngn: number; rate: number } | undefined>(undefined);

  // Order
  const [order, setOrder] = createSignal<OfframpOrder | undefined>(undefined);
  const [idemKey, setIdemKey] = createSignal('');

  const usdc = () => Number(usdcInput()) || 0;
  const overBalance = () => usdc() > usdcAmount() + 1e-9;

  // Opening resets the sheet and loads what the first step needs.
  createEffect(
    () => props.open,
    (open) => {
      if (!open) return;
      setStep('to');
      setMessage('');
      setPayee(undefined);
      setBank(undefined);
      setBankQuery('');
      setAcct('');
      setUsdcInput('');
      setQuote(undefined);
      setOrder(undefined);
      setSaved(undefined);
      void refreshBalance();
      void listBeneficiaries().then(setSaved, () => setSaved([]));
      void listBanks().then(setBanks, () => {});
    },
  );

  // OPay's auto-resolve: a bank + 10 digits looks the account up, no button.
  // The backend returns the bank-verified name (and saves the beneficiary).
  let resolveSeq = 0;
  createEffect(
    () =>
      props.open && step() === 'bank' && bank() && acct().length === 10
        ? `${bank()!.bank_code}:${acct()}`
        : '',
    (key) => {
      if (!key) return;
      const seq = ++resolveSeq;
      const [code, number] = key.split(':');
      setResolving(true);
      setMessage('');
      createBeneficiary(code!, number!).then(
        (created) => {
          if (seq !== resolveSeq) return;
          setResolving(false);
          setSaved((list) => [created, ...(list ?? []).filter((b) => b.id !== created.id)]);
          setPayee(created);
          setStep('amount');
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
    () => (props.open && (step() === 'amount' || step() === 'confirm') ? usdc() : 0),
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

  function choose(beneficiary: Beneficiary) {
    setPayee(beneficiary);
    setMessage('');
    setStep('amount');
  }

  function toConfirm() {
    if (!(usdc() > 0)) {
      setMessage('Enter an amount above zero.');
      return;
    }
    if (overBalance()) {
      setMessage(`Reduce the amount to ${usdcAmount().toFixed(2)} USDC.`);
      return;
    }
    if (kyc() && !kyc()?.verified) {
      props.onClose();
      setKycSheetOpen(true);
      return;
    }
    setMessage('');
    setIdemKey(crypto.randomUUID());
    setStep('confirm');
  }

  async function confirmWithPasskey() {
    const to = payee();
    if (!to || busy()) return;
    setBusy(true);
    setMessage('');
    try {
      const created = await createOfframpOrder({
        amountStablecoin: usdc(),
        beneficiaryId: to.id,
        idempotencyKey: idemKey(),
      });
      setOrder(created);
      setStep('done');
      void refreshActivity();
    } catch (error) {
      if (error instanceof PasskeyCancelled) {
        setMessage('Confirmation cancelled — nothing was sent.');
      } else {
        const text = error instanceof Error ? error.message : 'Something went wrong. Try again.';
        if (text === 'kyc') {
          props.onClose();
          setKycSheetOpen(true);
        } else {
          setMessage(text);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  function done() {
    props.onClose();
    void refreshBalance();
    void refreshActivity();
  }

  return (
    <Sheet open={props.open} onClose={() => (busy() ? undefined : props.onClose())}>
      <div class="co">
        <Switch>
          {/* ---- Recipient: saved beneficiaries first (Spenda), like OPay's
                beneficiary home. ---- */}
          <Match when={step() === 'to'}>
            <h2 class="co__title">Withdraw to bank</h2>
            <Show when={saved()} fallback={<p class="co__hint">Loading your accounts…</p>}>
              {(list) => (
                <Show
                  when={list().length > 0}
                  fallback={<p class="co__hint">Pay a bank account — it's verified and saved for next time.</p>}
                >
                  <div class="co__list">
                    <For each={list()}>
                      {(b) => (
                        <button class="co__row" type="button" onClick={() => choose(b)}>
                          <span class="co__avatar">{initials(b.account_name)}</span>
                          <span class="co__names">
                            <span class="co__name">{b.account_name}</span>
                            <span class="co__meta">
                              {b.bank_name} ···{b.account_number.slice(-4)}
                            </span>
                          </span>
                          <PhIcon name="arrows-left-right" size={16} />
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              )}
            </Show>
            <button class="co__secondary" type="button" onClick={() => setStep('bank')}>
              <PhIcon name="plus" size={16} /> New bank account
            </button>
          </Match>

          {/* ---- New account: bank picker + NUBAN, auto-resolved at 10
                digits to the bank-verified name (OPay). ---- */}
          <Match when={step() === 'bank'}>
            <h2 class="co__title">New bank account</h2>
            <Show
              when={bank()}
              fallback={
                <>
                  <input
                    class="co__input"
                    placeholder="Search banks"
                    value={bankQuery()}
                    onInput={(e) => setBankQuery(e.currentTarget.value)}
                  />
                  <div class="co__list co__list--banks">
                    <For each={filteredBanks()}>
                      {(b) => (
                        <button class="co__row" type="button" onClick={() => setBank(b)}>
                          <span class="co__avatar co__avatar--bank">
                            <PhIcon name="bank" size={16} />
                          </span>
                          <span class="co__name">{b.name}</span>
                        </button>
                      )}
                    </For>
                  </div>
                </>
              }
            >
              <button class="co__picked" type="button" onClick={() => setBank(undefined)}>
                <PhIcon name="bank" size={16} /> {bank()!.name} <span class="co__change">Change</span>
              </button>
              <input
                class="co__input"
                inputmode="numeric"
                maxlength="10"
                placeholder="Account number (10 digits)"
                value={acct()}
                onInput={(e) => setAcct(e.currentTarget.value.replace(/\D/g, '').slice(0, 10))}
              />
              <Show when={resolving()}>
                <p class="co__hint">Confirming account name…</p>
              </Show>
            </Show>
            <Show when={message()}>
              <p class="co__error">{message()}</p>
            </Show>
            <button class="co__secondary" type="button" onClick={() => { setMessage(''); setStep('to'); }}>
              Back
            </button>
          </Match>

          {/* ---- Amount: payee pinned on top (OPay), naira quote + balance
                guard inline (Spenda's exceeds-balance message). ---- */}
          <Match when={step() === 'amount'}>
            <h2 class="co__title">Withdraw</h2>
            <Show when={payee()}>
              {(to) => (
                <button class="co__payee" type="button" onClick={() => setStep('to')}>
                  <span class="co__avatar">{initials(to().account_name)}</span>
                  <span class="co__names">
                    <span class="co__name">{to().account_name}</span>
                    <span class="co__meta">
                      {to().bank_name} ···{to().account_number.slice(-4)}
                    </span>
                  </span>
                  <span class="co__change">Change</span>
                </button>
              )}
            </Show>
            <div class="co__amount">
              <input
                class="co__amount-input"
                inputmode="decimal"
                placeholder="0"
                value={usdcInput()}
                onInput={(e) => setUsdcInput(e.currentTarget.value.replace(/[^0-9.]/g, ''))}
              />
              <span class="co__unit">USDC</span>
            </div>
            <div class="co__balance">
              <span>Balance: {usdcAmount().toFixed(2)} USDC</span>
              <button
                class="co__max"
                type="button"
                onClick={() => setUsdcInput(String(usdcAmount()))}
              >
                Max
              </button>
            </div>
            <Show when={quote() && usdc() > 0}>
              <p class="co__quote">
                They receive ≈ {ngn(quote()!.ngn)} · ₦{Math.round(quote()!.rate).toLocaleString()}/$1
              </p>
            </Show>
            <Show when={message()}>
              <p class="co__error">{message()}</p>
            </Show>
            <button class="co__primary" type="button" onClick={() => toConfirm()}>
              Continue
            </button>
          </Match>

          {/* ---- Confirm: Spenda's TransferConfirmDetailsCard, sealed with
                the passkey (their pinAttestation, our Face ID). ---- */}
          <Match when={step() === 'confirm'}>
            <h2 class="co__title">Confirm withdrawal</h2>
            <div class="co__card">
              <div class="co__crow">
                <span class="co__label">To</span>
                <span class="co__value">{payee()?.account_name}</span>
              </div>
              <div class="co__crow">
                <span class="co__label">Bank</span>
                <span class="co__value">
                  {payee()?.bank_name} ···{payee()?.account_number.slice(-4)}
                </span>
              </div>
              <div class="co__crow">
                <span class="co__label">You send</span>
                <span class="co__value">{usdc().toFixed(2)} USDC</span>
              </div>
              <Show when={quote()}>
                <div class="co__crow">
                  <span class="co__label">They receive</span>
                  <span class="co__value">≈ {ngn(quote()!.ngn)}</span>
                </div>
                <div class="co__crow">
                  <span class="co__label">Rate</span>
                  <span class="co__value">₦{Math.round(quote()!.rate).toLocaleString()}/$1</span>
                </div>
              </Show>
            </div>
            <Show when={message()}>
              <p class="co__error">{message()}</p>
            </Show>
            <button class="co__primary" type="button" onClick={() => void confirmWithPasskey()}>
              {busy() ? 'Waiting for passkey…' : 'Confirm with passkey'}
            </button>
            <button
              class="co__secondary"
              type="button"
              onClick={() => { setMessage(''); setStep('amount'); }}
            >
              Back
            </button>
          </Match>

          {/* ---- Done: order placed; the on-chain wallet send settles it. ---- */}
          <Match when={step() === 'done'}>
            <div class="co__done">
              <span class="co__done-icon">
                <PhIcon name="hand-coins" size={24} />
              </span>
              <h2 class="co__title">Withdrawal placed</h2>
              <p class="co__hint">
                {order()?.amount_stablecoin} USDC → {order()?.account_name} ·{' '}
                {order()?.bank_name}. The payment from your wallet completes it — track it in
                Activity.
              </p>
              <button class="co__primary" type="button" onClick={() => done()}>
                Done
              </button>
            </div>
          </Match>
        </Switch>
      </div>
    </Sheet>
  );
}
