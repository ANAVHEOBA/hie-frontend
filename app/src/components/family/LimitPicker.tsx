import { For, Show } from 'solid-js';
import { cleanAmount } from '../send/AmountPad';
import { PERIODS, inNaira } from '../../lib/family';

// How much, and how often it comes back.

const CHIPS = ['10', '20', '50', '100', '200'].map((amount) => ({ label: `$${amount}`, amount }));

export default function LimitPicker(props: {
  /** The question, and the field's name, when it isn't a family limit. */
  label?: string;
  name?: string;
  /** Quick amounts, when the usual ones don't fit. */
  chips?: { label: string; amount: string }[];
  amount: string;
  onAmount: (amount: string) => void;
  /** Left out when it can't change. */
  days?: number;
  onDays?: (days: number) => void;
}) {
  return (
    <div class="ob__amount-card">
      <p class="ob__amount-label">{props.label ?? 'They can take up to'}</p>
      <div class="ob__amount-input-wrap">
        <span class="ob__amount-prefix">$</span>
        <input
          class="ob__amount-input"
          aria-label={props.name ?? 'Limit in dollars'}
          inputmode="decimal"
          placeholder="0"
          value={props.amount}
          onInput={(event) => {
            const next = cleanAmount(event.currentTarget.value);
            event.currentTarget.value = next;
            props.onAmount(next);
          }}
        />
      </div>
      <p class="tg__naira">{inNaira(Number(props.amount))}</p>
      <div class="ob__chips tg__chips">
        <For each={props.chips ?? CHIPS}>
          {(chip) => (
            <button
              class={{ ob__chip: true, 'fam__chip--on': props.amount === chip.amount }}
              type="button"
              onClick={() => props.onAmount(chip.amount)}
            >
              {chip.label}
            </button>
          )}
        </For>
      </div>
      <Show when={props.days}>
        <div class="fam__periods" role="group" aria-label="How often">
          <For each={PERIODS}>
            {(item) => (
              <button
                class={{ fam__period: true, 'fam__period--on': props.days === item.days }}
                type="button"
                aria-pressed={props.days === item.days ? 'true' : 'false'}
                onClick={() => props.onDays?.(item.days)}
              >
                Every {item.tab.toLowerCase()}
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
