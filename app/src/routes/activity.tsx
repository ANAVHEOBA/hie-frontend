import { Title } from '@solidjs/meta';
import { For, Show } from 'solid-js';
import { activity, refreshActivity, type Tx } from '../lib/activity';
import { TxEmpty, TxRow, TxShimmer } from '../components/activity/TxRow';
import './stub.css';

// Full history — OPay's grouping: sections per day ("Today", "Yesterday",
// then dates), each a card of unified transaction rows.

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
  if (typeof window !== 'undefined') void refreshActivity();

  return (
    <main class="stub">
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
            <For each={grouped(txs())}>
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
