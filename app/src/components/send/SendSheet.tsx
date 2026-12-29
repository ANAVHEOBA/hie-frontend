import { For, Match, Show, Switch, createEffect, createSignal } from 'solid-js';
import Sheet from '../Sheet';
import { PhIcon } from '../home/icons';
import { kyc, setKycSheetOpen } from '../../lib/kyc';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { refreshActivity } from '../../lib/activity';
import { PasskeyCancelled } from '../../lib/webauthn';
import { isStellarAddress, lookupUser } from '../../lib/send';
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
import './send.css';

// The unified Send flow — Spenda's TransferType chooser (their Spenda ID /
// Bank Account / Stablecoins fork, ours: Hie tag / Bank account /
// Stablecoins) with OPay's recents-on-top shortcut, converging on one
// amount screen, one confirm card and one passkey ceremony (Revolut's
// single PaymentConfirmationUI + PaymentAuth). Withdraw is the same sheet
// deep-linked into the bank rail (scope="bank").

type Recipient =
  | { kind: 'bank'; beneficiary: Beneficiary }
  | { kind: 'user'; username: string; address: string }
  | { kind: 'address'; address: string };

type Step = 'type' | 'user' | 'to' | 'bank' | 'address' | 'amount' | 'confirm' | 'done';

/** Which door the sheet opened through: the chooser, or straight into a rail. */
export type SendScope = 'all' | 'bank' | 'user' | 'address';

const ngn = (value: number) =>
  `₦${value.toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

const shortAddress = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export default function SendSheet(props: {
  open: boolean;
  scope: SendScope;
  onClose: () => void;
}) {
  const [step, setStep] = createSignal<Step>('type');
  const [message, setMessage] = createSignal('');
  const [busy, setBusy] = createSignal(false);

  // Recipient
  const [payee, setPayee] = createSignal<Recipient | undefined>(undefined);
  const [saved, setSaved] = createSignal<Beneficiary[] | undefined>(undefined);

  // Hie tag rail
  const [tagInput, setTagInput] = createSignal('');
  const [tagHit, setTagHit] = createSignal<{ username: string; address: string } | null>(null);
  const [tagSearching, setTagSearching] = createSignal(false);

  // Bank rail (new account)
  const [banks, setBanks] = createSignal<Bank[]>([]);
  const [bankQuery, setBankQuery] = createSignal('');
  const [bank, setBank] = createSignal<Bank | undefined>(undefined);
  const [acct, setAcct] = createSignal('');
  const [resolving, setResolving] = createSignal(false);

  // Stablecoin rail
  const [addrInput, setAddrInput] = createSignal('');

  // Amount + order
  const [usdcInput, setUsdcInput] = createSignal('');
  const [quote, setQuote] = createSignal<{ ngn: number; rate: number } | undefined>(undefined);
  const [order, setOrder] = createSignal<OfframpOrder | undefined>(undefined);
  const [idemKey, setIdemKey] = createSignal('');

  const usdc = () => Number(usdcInput()) || 0;
  const overBalance = () => usdc() > usdcAmount() + 1e-9;
  const bankRail = () => payee()?.kind === 'bank';

  // Opening resets the sheet; Withdraw deep-links past the chooser.
  createEffect(
    () => (props.open ? props.scope : ''),
    (scope) => {
      if (!scope) return;
      setStep(
        scope === 'bank' ? 'to' : scope === 'user' ? 'user' : scope === 'address' ? 'address' : 'type',
      );
      setMessage('');
      setPayee(undefined);
      setTagInput('');
      setTagHit(null);
      setBank(undefined);
      setBankQuery('');
      setAcct('');
      setAddrInput('');
      setUsdcInput('');
      setQuote(undefined);
      setOrder(undefined);
      setSaved(undefined);
      void refreshBalance();
      void listBeneficiaries().then(setSaved, () => setSaved([]));
      void listBanks().then(setBanks, () => {});
    },
  );

  // Hie tag live lookup (OPay's to-OPay search), sequence-guarded.
  let tagSeq = 0;
  createEffect(
    () =>
      props.open && step() === 'user' ? tagInput().trim().replace(/^@/, '').toLowerCase() : '',
    (tag) => {
      const seq = ++tagSeq;
      setTagHit(null);
      if (tag.length < 3) {
        setTagSearching(false);
        return;
      }
      setTagSearching(true);
      lookupUser(tag).then(
        (hit) => {
          if (seq !== tagSeq) return;
          setTagSearching(false);
          setTagHit(hit ? { username: hit.username, address: hit.contract_address } : null);
        },
        () => {
          if (seq === tagSeq) setTagSearching(false);
        },
      );
    },
  );

  // OPay's auto-resolve: bank + 10 digits looks the account up, no button.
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
          choose({ kind: 'bank', beneficiary: created });
        },
        (error: unknown) => {
          if (seq !== resolveSeq) return;
          setResolving(false);
          setMessage(error instanceof Error ? error.message : 'Could not confirm that account.');
        },
      );
    },
  );

  // Live sell-side quote — bank rail only (USDC -> USDC has no rate).
  let quoteSeq = 0;
  createEffect(
    () =>
      props.open && bankRail() && (step() === 'amount' || step() === 'confirm') ? usdc() : 0,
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

  function choose(recipient: Recipient) {
    setPayee(recipient);
    setMessage('');
    setStep('amount');
  }

  /** Back out of a rail: to the chooser if we came through it, else close. */
  function exitRail() {
    setMessage('');
    if (props.scope === 'all') setStep('type');
    else props.onClose();
  }

  /** "Change" on the amount screen returns to the payee's own rail step. */
  function changePayee() {
    const p = payee();
    setStep(p?.kind === 'user' ? 'user' : p?.kind === 'address' ? 'address' : 'to');
  }

  const payeeName = () => {
    const p = payee();
    if (!p) return '';
    if (p.kind === 'bank') return p.beneficiary.account_name;
    if (p.kind === 'user') return `@${p.username}`;
    return shortAddress(p.address);
  };

  const payeeMeta = () => {
    const p = payee();
    if (!p) return '';
    if (p.kind === 'bank')
      return `${p.beneficiary.bank_name} ···${p.beneficiary.account_number.slice(-4)}`;
    if (p.kind === 'user') return 'Hie · instant';
    return 'Stellar address';
  };

  const payeeAvatar = () => {
    const p = payee();
    if (p?.kind === 'bank') return initials(p.beneficiary.account_name);
    if (p?.kind === 'user') return p.username.slice(0, 2).toUpperCase();
    return '◆';
  };

  function toConfirm() {
    if (!(usdc() > 0)) {
      setMessage('Enter an amount above zero.');
      return;
    }
    if (overBalance()) {
      setMessage(`Reduce the amount to ${usdcAmount().toFixed(2)} USDC.`);
      return;
    }
    if (bankRail() && kyc() && !kyc()?.verified) {
      props.onClose();
      setKycSheetOpen(true);
      return;
    }
    setMessage('');
    setIdemKey(crypto.randomUUID());
    setStep('confirm');
  }

  async function confirmWithPasskey() {
    const p = payee();
    if (!p || busy() || p.kind !== 'bank') return;
    setBusy(true);
    setMessage('');
    try {
      const created = await createOfframpOrder({
        amountStablecoin: usdc(),
        beneficiaryId: p.beneficiary.id,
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
          {/* ---- Rail chooser (Spenda's TransferType) with recents on top
                (OPay's shortcut: a recent skips the fork entirely). ---- */}
          <Match when={step() === 'type'}>
            <h2 class="co__title">Send</h2>
            <Show when={(saved()?.length ?? 0) > 0}>
              <p class="co__section">Recents</p>
              <div class="co__list">
                <For each={saved()!.slice(0, 3)}>
                  {(b) => (
                    <button
                      class="co__row"
                      type="button"
                      onClick={() => choose({ kind: 'bank', beneficiary: b })}
                    >
                      <span class="co__avatar">{initials(b.account_name)}</span>
                      <span class="co__names">
                        <span class="co__name">{b.account_name}</span>
                        <span class="co__meta">
                          {b.bank_name} ···{b.account_number.slice(-4)}
                        </span>
                      </span>
                    </button>
                  )}
                </For>
              </div>
            </Show>
            <p class="co__section">Send to</p>
            <div class="co__list">
              <button class="co__row" type="button" onClick={() => setStep('user')}>
                <span class="co__avatar co__avatar--rail">
                  <PhIcon name="user" size={16} />
                </span>
                <span class="co__names">
                  <span class="co__name">Hie tag</span>
                  <span class="co__meta">@username · instant and free</span>
                </span>
              </button>
              <button class="co__row" type="button" onClick={() => setStep('to')}>
                <span class="co__avatar co__avatar--rail">
                  <PhIcon name="bank" size={16} />
                </span>
                <span class="co__names">
                  <span class="co__name">Bank account</span>
                  <span class="co__meta">Naira to any Nigerian bank</span>
                </span>
              </button>
              <button class="co__row" type="button" onClick={() => setStep('address')}>
                <span class="co__avatar co__avatar--rail">
                  <PhIcon name="arrows-left-right" size={16} />
                </span>
                <span class="co__names">
                  <span class="co__name">Stablecoins</span>
                  <span class="co__meta">USDC to a wallet address</span>
                </span>
              </button>
            </div>
          </Match>

          {/* ---- Hie tag rail: live username lookup. ---- */}
          <Match when={step() === 'user'}>
            <h2 class="co__title">Send to a Hie tag</h2>
            <input
              class="co__input"
              placeholder="@username"
              value={tagInput()}
              onInput={(e) => setTagInput(e.currentTarget.value)}
            />
            <Show when={tagSearching()}>
              <p class="co__hint">Searching…</p>
            </Show>
            <Show when={tagHit()}>
              {(hit) => (
                <button
                  class="co__row co__row--card"
                  type="button"
                  onClick={() =>
                    choose({ kind: 'user', username: hit().username, address: hit().address })
                  }
                >
                  <span class="co__avatar">{hit().username.slice(0, 2).toUpperCase()}</span>
                  <span class="co__names">
                    <span class="co__name">@{hit().username}</span>
                    <span class="co__meta">Hie · instant</span>
                  </span>
                </button>
              )}
            </Show>
            <Show when={!tagSearching() && !tagHit() && tagInput().trim().length >= 3}>
              <p class="co__hint">Nobody has that tag yet.</p>
            </Show>
            <button class="co__secondary" type="button" onClick={() => exitRail()}>
              Back
            </button>
          </Match>

          {/* ---- Bank rail: saved beneficiaries (Spenda). ---- */}
          <Match when={step() === 'to'}>
            <h2 class="co__title">{props.scope === 'bank' ? 'Withdraw to bank' : 'Send to a bank'}</h2>
            <Show when={saved()} fallback={<p class="co__hint">Loading your accounts…</p>}>
              {(list) => (
                <Show
                  when={list().length > 0}
                  fallback={
                    <p class="co__hint">Pay a bank account — it's verified and saved for next time.</p>
                  }
                >
                  <div class="co__list">
                    <For each={list()}>
                      {(b) => (
                        <button
                          class="co__row"
                          type="button"
                          onClick={() => choose({ kind: 'bank', beneficiary: b })}
                        >
                          <span class="co__avatar">{initials(b.account_name)}</span>
                          <span class="co__names">
                            <span class="co__name">{b.account_name}</span>
                            <span class="co__meta">
                              {b.bank_name} ···{b.account_number.slice(-4)}
                            </span>
                          </span>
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
            <Show when={props.scope === 'all'}>
              <button class="co__secondary" type="button" onClick={() => exitRail()}>
                Back
              </button>
            </Show>
          </Match>

          {/* ---- New bank account: picker + NUBAN auto-resolve (OPay). ---- */}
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
                          <span class="co__avatar co__avatar--rail">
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
                <PhIcon name="bank" size={16} /> {bank()!.name}{' '}
                <span class="co__change">Change</span>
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
            <button
              class="co__secondary"
              type="button"
              onClick={() => {
                setMessage('');
                setStep('to');
              }}
            >
              Back
            </button>
          </Match>

          {/* ---- Stablecoin rail: paste a Stellar address. ---- */}
          <Match when={step() === 'address'}>
            <h2 class="co__title">Send stablecoins</h2>
            <p class="co__hint">USDC on Stellar. Paste the destination address.</p>
            <input
              class="co__input"
              placeholder="G… or C… address"
              value={addrInput()}
              onInput={(e) => setAddrInput(e.currentTarget.value.trim())}
            />
            <Show when={addrInput().length > 10 && !isStellarAddress(addrInput())}>
              <p class="co__error">That's not a Stellar address.</p>
            </Show>
            <button
              class="co__primary"
              type="button"
              disabled={!isStellarAddress(addrInput())}
              onClick={() => choose({ kind: 'address', address: addrInput() })}
            >
              Continue
            </button>
            <button class="co__secondary" type="button" onClick={() => exitRail()}>
              Back
            </button>
          </Match>

          {/* ---- Amount: payee pinned (OPay), rail line + balance guard
                (Spenda). ---- */}
          <Match when={step() === 'amount'}>
            <h2 class="co__title">{bankRail() ? 'Withdraw' : 'Send'}</h2>
            <button class="co__payee" type="button" onClick={() => changePayee()}>
              <span class="co__avatar">{payeeAvatar()}</span>
              <span class="co__names">
                <span class="co__name">{payeeName()}</span>
                <span class="co__meta">{payeeMeta()}</span>
              </span>
              <span class="co__change">Change</span>
            </button>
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
              <button class="co__max" type="button" onClick={() => setUsdcInput(String(usdcAmount()))}>
                Max
              </button>
            </div>
            <Switch>
              <Match when={bankRail() && quote() && usdc() > 0}>
                <p class="co__quote">
                  They receive ≈ {ngn(quote()!.ngn)} · ₦{Math.round(quote()!.rate).toLocaleString()}
                  /$1
                </p>
              </Match>
              <Match when={payee()?.kind === 'user'}>
                <p class="co__quote">Arrives in seconds · No fee</p>
              </Match>
              <Match when={payee()?.kind === 'address'}>
                <p class="co__quote">Network: Stellar</p>
              </Match>
            </Switch>
            <Show when={message()}>
              <p class="co__error">{message()}</p>
            </Show>
            <button class="co__primary" type="button" onClick={() => toConfirm()}>
              Continue
            </button>
          </Match>

          {/* ---- Confirm: one card, one passkey (Revolut's shared
                PaymentConfirmationUI + PaymentAuth). ---- */}
          <Match when={step() === 'confirm'}>
            <h2 class="co__title">{bankRail() ? 'Confirm withdrawal' : 'Confirm send'}</h2>
            <div class="co__card">
              <div class="co__crow">
                <span class="co__label">To</span>
                <span class="co__value">{payeeName()}</span>
              </div>
              <Show when={payee()?.kind === 'bank'}>
                <div class="co__crow">
                  <span class="co__label">Bank</span>
                  <span class="co__value">{payeeMeta()}</span>
                </div>
              </Show>
              <Show when={payee()?.kind === 'address'}>
                <div class="co__crow">
                  <span class="co__label">Network</span>
                  <span class="co__value">Stellar</span>
                </div>
              </Show>
              <div class="co__crow">
                <span class="co__label">You send</span>
                <span class="co__value">{usdc().toFixed(2)} USDC</span>
              </div>
              <Switch>
                <Match when={bankRail() && quote()}>
                  <div class="co__crow">
                    <span class="co__label">They receive</span>
                    <span class="co__value">≈ {ngn(quote()!.ngn)}</span>
                  </div>
                  <div class="co__crow">
                    <span class="co__label">Rate</span>
                    <span class="co__value">
                      ₦{Math.round(quote()!.rate).toLocaleString()}/$1
                    </span>
                  </div>
                </Match>
                <Match when={payee()?.kind === 'user'}>
                  <div class="co__crow">
                    <span class="co__label">Arrives</span>
                    <span class="co__value">Instantly · no fee</span>
                  </div>
                </Match>
              </Switch>
            </div>
            <Show when={message()}>
              <p class="co__error">{message()}</p>
            </Show>
            <Show
              when={bankRail()}
              fallback={
                <>
                  <button class="co__primary" type="button" disabled>
                    Confirm with passkey
                  </button>
                  <p class="co__hint co__hint--center">
                    {payee()?.kind === 'user' ? 'Hie tag' : 'Stablecoin'} sends land in the next
                    build — bank withdrawals work today.
                  </p>
                </>
              }
            >
              <button class="co__primary" type="button" onClick={() => void confirmWithPasskey()}>
                {busy() ? 'Waiting for passkey…' : 'Confirm with passkey'}
              </button>
            </Show>
            <button
              class="co__secondary"
              type="button"
              onClick={() => {
                setMessage('');
                setStep('amount');
              }}
            >
              Back
            </button>
          </Match>

          {/* ---- Done (bank rail): order placed; the wallet send settles it. ---- */}
          <Match when={step() === 'done'}>
            <div class="co__done">
              <span class="co__done-icon">
                <PhIcon name="hand-coins" size={24} />
              </span>
              <h2 class="co__title">Withdrawal placed</h2>
              <p class="co__hint">
                {order()?.amount_stablecoin} USDC → {order()?.account_name} · {order()?.bank_name}.
                The payment from your wallet completes it — track it in Activity.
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
