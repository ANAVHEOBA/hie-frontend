import { Title } from '@solidjs/meta';
import { For, Show, createEffect, createSignal } from 'solid-js';
import { useNavigate, useParams } from '@solidjs/router';
import { getOfframp, refreshOfframp } from '../../lib/offramp';
import { getTransfer } from '../../lib/transfers';
import { refreshActivity } from '../../lib/activity';
import { withBase } from '../../lib/base';
import { bankTicket, shareReceipt, tagTicket, type Ticket } from '../../lib/receipt';
import './receipt.css';

// Spenda's receipt: a torn ticket with a live badge, and Share as image /
// Share as PDF at the foot. It opens the moment the transfer is sent and
// keeps itself up to date until the bank answers.

const POLL_MS = 3000;
/** Every few polls, have the server ask the payout partner directly. */
const ASK_EVERY = 4;

/** Hie tag payments carry this prefix in the address; the rest are bank payouts. */
const TAG_PREFIX = 't-';

/** Loads the receipt. `ask` has the server check with the payout partner. */
async function loadTicket(id: string, ask: boolean): Promise<Ticket> {
  if (id.startsWith(TAG_PREFIX)) return tagTicket(await getTransfer(id.slice(TAG_PREFIX.length)));
  return bankTicket(await (ask ? refreshOfframp(id) : getOfframp(id)));
}

export default function Receipt() {
  const params = useParams();
  const navigate = useNavigate();
  const [ticket, setTicket] = createSignal<Ticket | undefined>(undefined);
  const [problem, setProblem] = createSignal('');
  const [sharing, setSharing] = createSignal(false);

  createEffect(
    () => params.id ?? '',
    (id) => {
      if (!id) return;
      let stopped = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let polls = 0;
      let last: Ticket | undefined;

      const poll = async () => {
        clearTimeout(timer);
        if (stopped || document.hidden) return;
        polls += 1;
        try {
          const ask = last?.badge.tone === 'pending' && polls % ASK_EVERY === 0;
          const next = await loadTicket(id, ask);
          if (stopped) return;
          const settled = last && last.badge.text !== next.badge.text;
          last = next;
          setTicket(next);
          setProblem('');
          if (settled) void refreshActivity();
          if (next.final) return;
        } catch (error) {
          if (stopped) return;
          if (!last) {
            // A crash in our own code has a message, but not one for people.
            const ours = !(error instanceof Error) || error instanceof TypeError;
            setProblem(ours ? 'Could not load this receipt. Try again soon.' : error.message);
          };
        }
        timer = setTimeout(() => void poll(), POLL_MS);
      };
      const onVisible = () => {
        if (!document.hidden && !last?.final) void poll();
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
    const current = ticket();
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
        when={ticket()}
        fallback={<p class="rc__wait">{problem() || 'Loading receipt…'}</p>}
      >
        {(current) => (
          <>
            <section class="rc__ticket">
              <p class="rc__logo">
                <img src={withBase('/logo-mark.svg')} alt="" width="26" height="26" />
                Hie
              </p>
              <p class="rc__to">{current().heading}</p>
              <p class="rc__amount">{current().amount}</p>
              <p
                class={`rc__badge rc__badge--${current().badge.tone}`}
                role="status"
                aria-live="polite"
              >
                {current().badge.text}
              </p>
              <p class="rc__time">{current().time}</p>
              <dl class="rc__rows">
                <For each={current().rows}>
                  {(row) => (
                    <div class="rc__row">
                      <dt>{row.label}</dt>
                      <dd>{row.value}</dd>
                    </div>
                  )}
                </For>
              </dl>
            </section>

            <p class="rc__note">{current().note}</p>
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
