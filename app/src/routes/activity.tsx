import { Title } from '@solidjs/meta';
import { For, Show, createSignal, onSettled } from 'solid-js';
import { activity, markActivitySeen, refreshActivity, type Tx } from '../lib/activity';
import { TxEmpty, TxRow, TxShimmer } from '../components/activity/TxRow';
import Spending from '../components/activity/Spending';
import './stub.css';

// Full history: the week at a glance, filters, then OPay's grouping by day
// ("Today", "Yesterday", then dates).

const FILTERS: { label: string; keep: (tx: Tx) => boolean }[] = [
  { label: 'All', keep: () => true },
  { label: 'Money in', keep: (tx) => tx.sign === '+' },
  { label: 'Money out', keep: (tx) => tx.sign === '-' },
  { label: 'Family', keep: (tx) => tx.family === true },
  { label: 'Bank', keep: (tx) => tx.kind === 'withdrawal' || tx.kind === 'bank-deposit' },
];

function dayLabel(unix: number): string {
  const date = new Date(unix * 1000);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const same = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (same(date, today)) return 'Today';
  if (same(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    ...(date.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }),
  });
}

function grouped(txs: Tx[]): { label: string; txs: Tx[] }[] {
  const groups: { label: string; txs: Tx[] }[] = [];
  for (const tx of txs) {
    const label = dayLabel(tx.timeUnix);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.txs.push(tx);
    else groups.push({ label, txs: [tx] });
  }
  return groups;
}

export default function Activity() {
  const [filter, setFilter] = createSignal(0);
  onSettled(() => {
    void refreshActivity().then(markActivitySeen);
  });
  const shown = () => (activity() ?? []).filter(FILTERS[filter()].keep);

  return (
    <main class="stub act">
      <Title>Activity · Hie</Title>
      <h1 class="stub__title">Activity</h1>
      <Show
        when={activity()}
        fallback={
          <div class="tx-group-card">
            <TxShimmer />
            <TxShimmer />
            <TxShimmer />
          </div>
        }
      >
        {(txs) => (
          <Show
            when={txs().length > 0}
            fallback={<TxEmpty hint="Your full payment history will live here." />}
          >
            <Spending txs={txs()} />
            <div class="act__chips" role="group" aria-label="Show">
              <For each={FILTERS}>
                {(item, i) => (
                  <button
                    class={{ act__chip: true, 'act__chip--on': filter() === i() }}
                    type="button"
                    aria-pressed={filter() === i() ? 'true' : 'false'}
                    onClick={() => setFilter(i())}
                  >
                    {item.label}
                  </button>
                )}
              </For>
            </div>
            <For each={grouped(shown())} fallback={<TxEmpty hint="Nothing here. Try another filter." />}>
              {(group) => (
                <>
                  <p class="tx-group">{group.label}</p>
                  <div class="tx-group-card">
                    <For each={group.txs}>{(tx) => <TxRow tx={tx} />}</For>
                  </div>
                </>
              )}
            </For>
          </Show>
        )}
      </Show>
    </main>
  );
}
