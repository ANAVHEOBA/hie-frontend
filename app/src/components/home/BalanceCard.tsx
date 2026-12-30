import { createEffect, createSignal, Show } from 'solid-js';
import Sheet from '../Sheet';
import { ASSETS } from './AssetsSection';
import './BalanceCard.css';
import { withBase } from '../../lib/base';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { EARN_PAGE, hasSavings, refreshEarn, savedNow } from '../../lib/earn';
import { usd } from '../../lib/family';

// Balance hero — Revolut placement: account label, eye toggle, headline
// number. The number is a door: tapping it opens the per-chain balances
// sheet. It also counts up into place (their AnimatedBalanceKit move).
// The amount is the smart wallet's live USDC (≈ USD), from /wallet/balance.

const Chevron = (props: { size?: number }) => (
  <svg
    width={props.size ?? 16}
    height={props.size ?? 16}
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path fill="currentColor" d="M10,6L8.59,7.41 13.17,12l-4.58,4.59L10,18l6,-6z" />
  </svg>
);

const money = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export default function BalanceCard() {
  const [hideBalance, setHideBalance] = createSignal(
    typeof window !== 'undefined' && localStorage.getItem('hie-hide-balance') === '1',
  );
  const [sheetOpen, setSheetOpen] = createSignal(false);
  const [shown, setShown] = createSignal(0);

  // Count-up: tween the displayed amount into place over 600ms.
  function countUp(target: number) {
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / 600);
      const eased = 1 - (1 - t) ** 3;
      setShown(target * eased);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  if (typeof window !== 'undefined') {
    void refreshBalance();
    void refreshEarn();
  }

  // Count up whenever the live amount changes (cache paint, then the fresh
  // fetch landing). Two-function effect: track the amount, animate in apply.
  createEffect(
    () => usdcAmount(),
    (amount) => {
      if (typeof window !== 'undefined' && !hideBalance()) countUp(amount);
    },
  );

  function toggleBalance() {
    const next = !hideBalance();
    setHideBalance(next);
    localStorage.setItem('hie-hide-balance', next ? '1' : '');
    if (!next) countUp(usdcAmount());
  }

  return (
    <section class="balance" aria-label="Balance">
      <div class="balance__card">
        <button class="balance__label" type="button" onClick={toggleBalance}>
          <img src={withBase('/icons/usdc.svg')} width="14" height="14" alt="" />
          Personal · USDC
          <span
            class={[
              'balance__glyph',
              hideBalance() ? 'balance__glyph--hide' : 'balance__glyph--show',
            ]}
          />
        </button>
        <button
          class="balance__amount"
          type="button"
          onClick={() => setSheetOpen(true)}
        >
          {hideBalance() ? '****' : money(shown())}
          <Show when={!hideBalance()}>
            <Chevron />
          </Show>
        </button>
        {/* Money in Earn has left the number above; show where it went. */}
        <Show when={hasSavings()}>
          <a class="balance__earn" href={withBase(EARN_PAGE)}>
            + {hideBalance() ? '****' : usd(savedNow())} in Earn ›
          </a>
        </Show>
      </div>

      {/* Balances sheet — the multi-chain story behind the number. */}
      <Sheet open={sheetOpen()} onClose={() => setSheetOpen(false)}>
        <div class="balance-sheet__head">
          <p class="balance-sheet__title">Balances</p>
          <p class="balance-sheet__total">{money(usdcAmount())}</p>
        </div>
        {ASSETS.slice(0, 5).map((asset) => (
          <div class="sheet__row">
            <span class="balance-sheet__mark">
              <img src={withBase('/icons/usdc.svg')} width="36" height="36" alt="" />
              <img
                class="balance-sheet__chain"
                src={withBase(`/chains/${asset.key}.png`)}
                width="16"
                height="16"
                alt=""
              />
            </span>
            <span class="sheet__names">
              <span class="sheet__label">USDC</span>
              <span class="sheet__hint">{asset.chain}</span>
            </span>
            <span class="balance-sheet__amount">
              {/* Custody lands on Stellar; other chains are deposit rails. */}
              {asset.key === 'stellar' ? money(usdcAmount()) : '$0.00'}
            </span>
          </div>
        ))}
        <a class="balance-sheet__all" href={withBase('/assets')}>
          All chains
        </a>
      </Sheet>
    </section>
  );
}
