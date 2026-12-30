import { For } from 'solid-js';
import Sheet from '../Sheet';
import { PhIcon, type IconName } from '../home/icons';
import '../../routes/send/bank.css';

// Pieces of OPay's transfer flow shared by the bank and Hie tag pages.

/** OPay's anti-fat-finger magnitude tag over the amount ("Hundreds"). */
export function magnitude(value: number): string {
  if (value >= 1_000_000) return 'Millions';
  if (value >= 100_000) return 'Hundred thousands';
  if (value >= 10_000) return 'Ten thousands';
  if (value >= 1_000) return 'Thousands';
  if (value >= 100) return 'Hundreds';
  if (value >= 10) return 'Tens';
  return '';
}

/** OPay's Select Category sheet (IMG_1171), with our icon set. */
export const CATEGORIES: { group: string; items: { label: string; icon: IconName }[] }[] = [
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

/** Select Category (IMG_1171). Private to the sender. */
export function CategorySheet(props: {
  open: boolean;
  value: string;
  onPick: (label: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={props.open} onClose={() => props.onClose()}>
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
                        'ob__cat-cell--on': props.value === c.label,
                      }}
                      type="button"
                      onClick={() => props.onPick(props.value === c.label ? '' : c.label)}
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
        <button class="ob__confirm ob__confirm--sheet" type="button" onClick={() => props.onClose()}>
          Confirm
        </button>
      </div>
    </Sheet>
  );
}

/** Tick, clock or cross, drawn stroke by stroke. */
export function OutcomeMark(props: { kind: 'sent' | 'checking' | 'failed' }) {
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

export const QrIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" class="tg__line" aria-hidden="true">
    <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7.5 7.5h3v3h-3zM13.5 7.5h3v3h-3zM7.5 13.5h3v3h-3zM13.5 13.5h1M16.5 13.5v3h-3" />
  </svg>
);
