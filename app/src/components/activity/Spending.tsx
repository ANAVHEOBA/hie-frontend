import { For, createMemo } from 'solid-js';
import type { Tx } from '../../lib/activity';
import './spending.css';

// The last seven days at a glance: what went out, what came in, and a bar
// for each day. Money moved in and out of Earn is still mine, and failed
// payments never happened, so neither counts.

const DAY = 86_400_000;

const money = (value: number) =>
  value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);

export default function Spending(props: { txs: Tx[] }) {
  const week = createMemo(() => {
    const today = midnight(Date.now());
    const days = Array.from({ length: 7 }, (_, i) => {
      // Noon, so a clock change can't land on the wrong day.
      const start = midnight(today - (6 - i) * DAY + DAY / 2);
      return {
        start,
        name: new Date(start).toLocaleDateString('en-US', { weekday: 'narrow' }),
        in: 0,
        out: 0,
      };
    });
    for (const tx of props.txs) {
      if (tx.state === 'failed' || tx.kind === 'earn') continue;
      const day = days.find((item) => item.start === midnight(tx.timeUnix * 1000));
      if (day) day[tx.sign === '+' ? 'in' : 'out'] += tx.usdc;
    }
    const total = (side: 'in' | 'out') => days.reduce((sum, day) => sum + day[side], 0);
    const top = Math.max(...days.map((day) => Math.max(day.in, day.out)), 0.01);
    return { days, in: total('in'), out: total('out'), top };
  });
  const height = (value: number) => (value > 0 ? `${Math.max(7, (value / week().top) * 100)}%` : '4px');

  return (
    <section class="spend" aria-label="The last 7 days">
      <div class="spend__totals">
        <div>
          <p class="spend__label">Out · 7 days</p>
          <p class="spend__amount">{money(week().out)}</p>
        </div>
        <div>
          <p class="spend__label spend__label--in">In · 7 days</p>
          <p class="spend__amount spend__amount--in">{money(week().in)}</p>
        </div>
      </div>
      <div class="spend__days" aria-hidden="true">
        <For each={week().days}>
          {(day, i) => (
            <div class={{ spend__day: true, 'spend__day--today': i() === 6 }}>
              <div class="spend__bars">
                <span style={{ height: height(day.out), 'animation-delay': `${i() * 0.04}s` }} />
                <span
                  class="spend__in"
                  style={{ height: height(day.in), 'animation-delay': `${i() * 0.04 + 0.05}s` }}
                />
              </div>
              {day.name}
            </div>
          )}
        </For>
      </div>
    </section>
  );
}
