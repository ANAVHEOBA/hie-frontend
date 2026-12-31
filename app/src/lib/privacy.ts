import { createSignal } from 'solid-js';

// The eye next to the balance. Everywhere that shows the balance follows it.

const KEY = 'hie-hide-balance';

const [hidden, setHidden] = createSignal(
  typeof window !== 'undefined' && localStorage.getItem(KEY) === '1',
);

export const balanceHidden = hidden;

export function hideBalance(hide: boolean) {
  setHidden(hide);
  try {
    localStorage.setItem(KEY, hide ? '1' : '');
  } catch {
    /* private browsing */
  }
}
