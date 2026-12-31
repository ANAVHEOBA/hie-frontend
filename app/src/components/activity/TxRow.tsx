import { For, Show, createSignal } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import Sheet from '../Sheet';
import Avatar from '../Avatar';
import { withBase } from '../../lib/base';
import { PhIcon, type IconName } from '../home/icons';
import type { Tx } from '../../lib/activity';
import './tx.css';

// One row for every money event (Spenda's unified model) with OPay's row
// anatomy: type icon · title with the status line underneath · signed
// amount. Tapping opens the details sheet (Spenda's TransactionDetails
// meta: type chip, big amount, label/value rows).

const ICONS: Record<Tx['kind'], IconName> = {
  'bank-deposit': 'bank',
  'crypto-deposit': 'plus',
  withdrawal: 'hand-coins',
  tag: 'user',
  earn: 'chart-line-up',
};

const CHIP: Record<Tx['kind'], string> = {
  'bank-deposit': 'Bank transfer',
  'crypto-deposit': 'Crypto deposit',
  withdrawal: 'Withdrawal',
  tag: 'Hie tag',
  earn: 'Earn',
};

const amount = (tx: Tx) =>
  `${tx.sign}${tx.usdc.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}`;

/** Someone's face, or what kind of payment it was. */
function Mark(props: { tx: Tx; size: number }) {
  return (
    <span class="tx__mark">
      <Show
        when={props.tx.who}
        fallback={
          <span class="tx__icon" style={{ width: `${props.size}px`, height: `${props.size}px` }}>
            <PhIcon name={ICONS[props.tx.kind]} size={props.size / 2} />
          </span>
        }
      >
        {(who) => <Avatar name={who()} seed={who()} size={props.size} />}
      </Show>
      <svg class="tx__way" viewBox="0 0 16 16" aria-hidden="true">
        <path d={props.tx.sign === '+' ? 'M12 8H4.500M7.500 4.800 4.300 8l3.200 3.200' : 'M4 8h7.500M8.500 4.800 11.700 8l-3.200 3.200'} />
      </svg>
    </span>
  );
}

const when = (unix: number) =>
  new Date(unix * 1000).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export function TxRow(props: { tx: Tx }) {
  const navigate = useNavigate();
  const [open, setOpen] = createSignal(false);

  function show() {
    if (props.tx.receiptId) navigate(withBase(`/receipt/${props.tx.receiptId}`));
    else setOpen(true);
  }

  return (
    <>
      <button class="tx" type="button" onClick={() => show()}>
        <Mark tx={props.tx} size={44} />
        <span class="tx__names">
          <span class="tx__title">{props.tx.title}</span>
          {/* A payment that worked needs no label; the others do. */}
          <span class="tx__sub">
            <Show when={props.tx.state !== 'done'}>
              <span class={`tx__sub--${props.tx.state}`}>{props.tx.sub} · </span>
            </Show>
            {when(props.tx.timeUnix)}
          </span>
        </span>
        <span class={{
            tx__amount: true,
            'tx__amount--in': props.tx.sign === '+',
            'tx__amount--off': props.tx.state === 'failed',
          }}
        >
          {amount(props.tx)}
        </span>
      </button>

      <Sheet open={open()} onClose={() => setOpen(false)}>
        <div class="txd">
          <Mark tx={props.tx} size={56} />
          <p class="txd__chip">{CHIP[props.tx.kind]}</p>
          <p class="txd__amount">{amount(props.tx)}</p>
          <p class={`tx__sub tx__sub--${props.tx.state} txd__status`}>{props.tx.sub}</p>
          <div class="txd__rows">
            <div class="txd__row">
              <span class="txd__label">Date</span>
              <span class="txd__value">{when(props.tx.timeUnix)}</span>
            </div>
            <For each={props.tx.meta}>
              {(row) => (
                <div class="txd__row">
                  <span class="txd__label">{row.label}</span>
                  <span class="txd__value">{row.value}</span>
                </div>
              )}
            </For>
          </div>
          <button class="txd__done" type="button" onClick={() => setOpen(false)}>
            Done
          </button>
        </div>
      </Sheet>
    </>
  );
}

/** Loading placeholder — Spenda's TransactionItemShimmer, not a spinner. */
export function TxShimmer() {
  return (
    <div class="tx tx--shimmer" aria-hidden="true">
      <span class="tx__icon tx--pulse" />
      <span class="tx__names">
        <span class="tx--pulse tx--bar" style={{ width: '40%' }} />
        <span class="tx--pulse tx--bar" style={{ width: '24%' }} />
      </span>
      <span class="tx__amounts">
        <span class="tx--pulse tx--bar" style={{ width: '64px' }} />
      </span>
    </div>
  );
}

export function TxEmpty(props: { hint?: string }) {
  return (
    <div class="tx-empty">
      <span class="tx-empty__icon">
        <PhIcon name="receipt" size={26} />
      </span>
      <p class="tx-empty__text">No activity yet</p>
      <Show when={props.hint}>
        <p class="tx-empty__hint">{props.hint}</p>
      </Show>
    </div>
  );
}
