import { For, Show } from 'solid-js';
import './ActivitySection.css';
import { withBase } from '../../lib/base';
import { activity, refreshActivity } from '../../lib/activity';
import { TxEmpty, TxRow, TxShimmer } from '../activity/TxRow';

// Recent activity — Spenda's home grammar: a teaser of the latest few with
// "See all" → the Activity tab. Cache paints instantly; shimmer only on a
// truly cold start.

export default function ActivitySection() {
  if (typeof window !== 'undefined') void refreshActivity();
  const latest = () => activity()?.slice(0, 3);

  return (
    <section class="activity" aria-label="Transactions">
      <div class="activity__card">
        <Show
          when={latest()}
          fallback={
            <>
              <TxShimmer />
              <TxShimmer />
            </>
          }
        >
          {(txs) => (
            <Show
              when={txs().length > 0}
              fallback={<TxEmpty hint="Add money and it will show up here." />}
            >
              <For each={txs()}>{(tx) => <TxRow tx={tx} />}</For>
              <a class="activity__all" href={withBase('/activity')}>
                See all
              </a>
            </Show>
          )}
        </Show>
      </div>
    </section>
  );
}
