import { For, Show, type Component } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { withBase } from '../../lib/base';
import { percent, rateNow } from '../../lib/earn';

// Revolut's savings page: a photo behind everything, a few plain words on
// top, and what you are agreeing to on glass. Each line opens to say more.
// Photo: Kristin Hardwick, StockSnap DWWVTA8R8H (CC0).

const MARKS = {
  rate: 'M6 18 18 6M8 9.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM16 18.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7.500V12l3 2',
  out: 'M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14',
  shield: 'M12 3l7.500 2.800V11c0 5-3.300 8.300-7.500 10-4.200-1.700-7.500-5-7.500-10V5.800L12 3ZM12 8v4.500M12 15.800v.1',
  calendar: 'M4.500 6.500h15v13h-15zM4.500 10.500h15M8.500 4v4M15.500 4v4',
};

export const EarnMark: Component<{ name: keyof typeof MARKS }> = (props) => (
  <svg class="earn__mark" viewBox="0 0 24 24" aria-hidden="true">
    <path d={MARKS[props.name]} />
  </svg>
);

const TERMS: { mark: keyof typeof MARKS; title: string; text: string }[] = [
  {
    mark: 'rate',
    title: 'Interest rate',
    text: 'It goes up when more people borrow, and down when fewer do. It is not a promise.',
  },
  {
    mark: 'clock',
    title: 'Interest every second',
    text: 'Your money is lent to borrowers through Blend, on Stellar. What they pay is added to your savings as it is made.',
  },
  {
    mark: 'out',
    title: 'Take it out anytime',
    text: 'It usually takes seconds, and only your passkey can do it. If most of the money is lent out, you may have to wait.',
  },
  {
    mark: 'shield',
    title: 'Not insured',
    text: 'This is not a bank deposit. If Blend has a problem, or borrowers fail to pay, you could lose money.',
  },
];

export function EarnTerms() {
  return (
    <div class="earn__glass">
      <For each={TERMS}>
        {(term) => (
          <details class="earn__term">
            <summary>
              <EarnMark name={term.mark} />
              {term.title}
              <span class="earn__info" aria-hidden="true">
                i
              </span>
              <Show when={term.mark === 'rate' && rateNow()}>
                <b>{percent()}</b>
              </Show>
            </summary>
            <p>{term.text}</p>
          </details>
        )}
      </For>
    </div>
  );
}

export default function EarnStage(props: { children?: JSX.Element }) {
  return (
    <div class="earn__stage">
      <img class="earn__photo" src={withBase('/photos/earn.jpg')} alt="" />
      {props.children}
      <p class="earn__small">
        Rates change. Your money is lent through Blend and is not insured, so you could lose some of
        it.
      </p>
    </div>
  );
}
