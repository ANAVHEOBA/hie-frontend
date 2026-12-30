import { For } from 'solid-js';
import '../../routes/send/tag.css';

// OPay's number pad (IMG_1183), for typing money with a thumb.

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];

/** Digits and one point, at most two decimals: what a person means by money. */
export function cleanAmount(text: string): string {
  const [whole = '', ...rest] = text.replace(/[^0-9.]/g, '').split('.');
  const digits = whole.replace(/^0+(?=\d)/, '').slice(0, 7);
  return rest.length > 0 ? `${digits || '0'}.${rest.join('').slice(0, 2)}` : digits;
}

/** The amount after one key of the pad. */
export const pressKey = (amount: string, key: string) =>
  cleanAmount(key === 'back' ? amount.slice(0, -1) : amount + key);

export default function AmountPad(props: {
  label: string;
  disabled: boolean;
  onKey: (key: string) => void;
  onConfirm: () => void;
}) {
  return (
    <div class="tg__pad">
      <For each={KEYS}>
        {(key) => (
          <button
            class={{ tg__key: true, 'tg__key--zero': key === '0' }}
            type="button"
            onClick={() => props.onKey(key)}
          >
            {key}
          </button>
        )}
      </For>
      <button
        class="tg__key tg__key--back"
        type="button"
        aria-label="Delete"
        onClick={() => props.onKey('back')}
      >
        <DeleteIcon />
      </button>
      <button
        class="tg__key tg__key--confirm"
        type="button"
        disabled={props.disabled}
        onClick={() => props.onConfirm()}
      >
        {props.label}
      </button>
    </div>
  );
}

const DeleteIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" class="tg__line" aria-hidden="true">
    <path d="M8 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8l-6-7 6-7ZM11 9.5l5 5M16 9.5l-5 5" />
  </svg>
);
