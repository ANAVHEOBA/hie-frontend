import { Title } from '@solidjs/meta';
import { For, Show, createEffect, createSignal } from 'solid-js';
import { useNavigate, useParams } from '@solidjs/router';
import { getOfframp, refreshOfframp, type OfframpOrder } from '../../lib/offramp';
import { refreshActivity } from '../../lib/activity';
import { withBase } from '../../lib/base';
import {
  badgeOf,
  isFinal,
  naira,
  receiptRows,
  receiptTime,
  shareReceipt,
} from '../../lib/receipt';
import './receipt.css';

// Spenda's receipt: a torn ticket with a live badge, and Share as image /
// Share as PDF at the foot. It opens the moment the transfer is sent and
// keeps itself up to date until the bank answers.

const POLL_MS = 3000;
/** Every few polls, have the server ask the payout partner directly. */
const ASK_EVERY = 4;

export default function Receipt() {
  const params = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = createSignal<OfframpOrder | undefined>(undefined);
  const [problem, setProblem] = createSignal('');
  const [sharing, setSharing] = createSignal(false);

  createEffect(
    () => params.id ?? '',
    (id) => {
      if (!id) return;
      let stopped = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let polls = 0;
      let last: OfframpOrder | undefined;

      const poll = async () => {
        clearTimeout(timer);
        if (stopped || document.hidden) return;
        polls += 1;
        try {
          const ask = last?.deposit_state === 'sent' && polls % ASK_EVERY === 0;
          const next = await (ask ? refreshOfframp(id) : getOfframp(id));
          if (stopped) return;
          const settled = last && last.state !== next.state;
          last = next;
          setOrder(next);
          setProblem('');
          if (settled) void refreshActivity();
          if (isFinal(next)) return;
        } catch (error) {
          if (stopped) return;
          if (!last) setProblem(error instanceof Error ? error.message : 'Could not load this receipt.');
        }
        timer = setTimeout(() => void poll(), POLL_MS);
      };
      const onVisible = () => {
        if (!document.hidden && !(last && isFinal(last))) void poll();
      };
      document.addEventListener('visibilitychange', onVisible);
      void poll();
      return () => {
        stopped = true;
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', onVisible);
      };
    },
  );

  async function share(kind: 'image' | 'pdf') {
    const current = order();
    if (!current || sharing()) return;
    setSharing(true);
    setProblem('');
    try {
      await shareReceipt(current, kind);
    } catch {
      setProblem("Couldn't make the receipt file. Try again.");
    } finally {
      setSharing(false);
    }
  }

  return (
    <main class="rc">
      <Title>Receipt · Hie</Title>
      <header class="rc__bar">
        <button
          class="rc__back"
          type="button"
          aria-label="Back"
          onClick={() => navigate(withBase('/activity'))}
        >
          ‹
        </button>
        <h1 class="rc__title">Receipt</h1>
        <button class="rc__done" type="button" onClick={() => navigate(withBase('/'))}>
          Done
        </button>
      </header>

      <Show
        when={order()}
        fallback={<p class="rc__wait">{problem() || 'Loading receipt…'}</p>}
      >
        {(current) => (
          <>
            <section class="rc__ticket">
              <p class="rc__logo">
                <img src={withBase('/logo-mark.svg')} alt="" width="26" height="26" />
                Hie
              </p>
              <p class="rc__to">Sent to {current().account_name}</p>
              <p class="rc__amount">{naira(current().amount_ngn)}</p>
              <p
                class={`rc__badge rc__badge--${badgeOf(current()).tone}`}
                role="status"
                aria-live="polite"
              >
                {badgeOf(current()).text}
              </p>
              <p class="rc__time">{receiptTime(current().created_at_unix)}</p>
              <dl class="rc__rows">
                <For each={receiptRows(current())}>
                  {(row) => (
                    <div class="rc__row">
                      <dt>{row.label}</dt>
                      <dd>{row.value}</dd>
                    </div>
                  )}
                </For>
              </dl>
            </section>

            <p class="rc__note">{noteFor(current())}</p>
            <Show when={problem()}>
              <p class="rc__note rc__note--error">{problem()}</p>
            </Show>

            <footer class="rc__foot">
              <button type="button" disabled={sharing()} onClick={() => void share('image')}>
                Share as image
              </button>
              <button type="button" disabled={sharing()} onClick={() => void share('pdf')}>
                Share as PDF
              </button>
            </footer>
          </>
        )}
      </Show>
    </main>
  );
}

function noteFor(order: OfframpOrder): string {
  switch (order.state) {
    case 'completed':
      return 'The bank has confirmed this transfer.';
    case 'failed':
      return "The bank couldn't complete this transfer. Contact support with the Reference ID above.";
    case 'refunded':
      return 'This transfer was returned by the bank. Contact support with the Reference ID above.';
    default:
      break;
  }
  if (order.deposit_state === 'unsent') return 'No money left your wallet for this transfer.';
  if (order.deposit_state === 'sending') return 'Confirming with the network. This page updates by itself.';
  return 'Your money is on its way to the bank. This page updates by itself.';
}
