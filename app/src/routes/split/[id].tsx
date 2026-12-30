import { For, Show, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { useParams } from '@solidjs/router';
import Avatar from '../../components/Avatar';
import Sheet from '../../components/Sheet';
import { PhIcon } from '../../components/home/icons';
import { usd } from '../../lib/family';
import {
  SPLIT_PAGE,
  STATE_WORDS,
  getSplit,
  shareSplit,
  splitUrl,
  stopSplit,
  type SplitDetails,
} from '../../lib/split';
import { TransferApiError } from '../../lib/transfers';
import { withBase } from '../../lib/base';
import '../send/bank.css';
import '../../components/family/family.css';
import '../../components/split/split.css';

const RING = 2 * Math.PI * 88;
const WATCH_MS = 4000;

/** "today at 3:40 PM", "on Friday at 3:40 PM". */
function endsWhen(unix: number): string {
  const at = new Date(unix * 1000);
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return at.toDateString() === new Date().toDateString()
    ? `today at ${time}`
    : `on ${at.toLocaleDateString('en-US', { weekday: 'long' })} at ${time}`;
}

export default function SplitPage() {
  const params = useParams();
  const [link, setLink] = createSignal<SplitDetails | undefined>(undefined);
  const [missing, setMissing] = createSignal(false);
  const [copied, setCopied] = createSignal(false);
  const [stopping, setStopping] = createSignal(false);
  const [problem, setProblem] = createSignal('');

  const look = async () => {
    try {
      setLink(await getSplit(params.id ?? ''));
    } catch (error) {
      if (error instanceof TransferApiError && error.code === 'transfer_not_found') setMissing(true);
    }
  };

  onSettled(() => {
    void look();
    const timer = setInterval(() => {
      const state = link()?.state;
      if (!document.hidden && state !== 'processed') void look();
    }, WATCH_MS);
    return () => clearInterval(timer);
  });

  async function share(to: SplitDetails) {
    if (await shareSplit(to, usd(to.share_usdc))) flash();
  }
  async function copy(to: SplitDetails) {
    try {
      await navigator.clipboard.writeText(splitUrl(to));
      flash();
    } catch {
      // The browser said no; Share still works.
    }
  }
  function flash() {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function stop(to: SplitDetails) {
    setProblem('');
    try {
      await stopSplit(to.id);
      setStopping(false);
      await look();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    }
  }

  return (
    <main class="ob fam">
      <Title>Split Pay · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <a class="ob__back" href={withBase(SPLIT_PAGE)} aria-label="Back">
            ‹
          </a>
          <h1 class="ob__bar-title">{link()?.reference || 'Split Pay'}</h1>
        </header>

        <Show
          when={link()}
          fallback={<p class="fam__foot">{missing() ? "We couldn't find this link." : 'Loading…'}</p>}
        >
          {(to) => (
            <>
              <section class="fam__ring-card">
                <div class="fam__ring">
                  <svg viewBox="0 0 200 200" aria-hidden="true">
                    <circle cx="100" cy="100" r="88" />
                    <Show when={to().joined > 0}>
                      <circle
                        class="fam__ring-on"
                        cx="100"
                        cy="100"
                        r="88"
                        stroke-dasharray={`${(RING * to().joined) / to().people} ${RING}`}
                      />
                    </Show>
                  </svg>
                  <div class="fam__ring-in">
                    <span class="fam__ring-amount">
                      {to().joined} of {to().people}
                    </span>
                    <span class="fam__sub">joined</span>
                  </div>
                </div>
                <span class={['spl__state', `spl__state--${to().state}`]}>
                  {STATE_WORDS[to().state]}
                </span>
                <p class="fam__sub">
                  {usd(to().share_usdc)} each · {usd(to().paid_usdc)} of {usd(to().total_usdc)} paid out
                </p>
              </section>

              <Show when={to().state === 'active'}>
                <button class="spl__link" type="button" onClick={() => void copy(to())}>
                  <span>{splitUrl(to()).replace(/^https?:\/\//, '')}</span>
                  <PhIcon name="copy" size={18} />
                  {copied() ? 'Copied' : 'Copy'}
                </button>
                <button class="ob__confirm" type="button" onClick={() => void share(to())}>
                  Share link
                </button>
                <p class="fam__foot">It ends {endsWhen(to().expires_at_unix)}.</p>
              </Show>

              <h2 class="fam__caption">Who joined</h2>
              <div class="fam__list">
                <For each={to().joiners} fallback={<p class="fam__none">Nobody yet.</p>}>
                  {(person) => (
                    <div class="fam__row">
                      <Avatar name={person.tag ?? 'H'} seed={person.tag ?? ''} size={36} />
                      <span class="fam__names">
                        <span class="fam__name">{person.tag ? `@${person.tag}` : 'A Hie user'}</span>
                        <span class="fam__sub">{person.paid ? 'Paid' : 'On its way'}</span>
                      </span>
                      <span class="fam__name">{usd(to().share_usdc)}</span>
                    </div>
                  )}
                </For>
              </div>

              <Show when={to().state === 'active'}>
                <button class="fam__remove" type="button" onClick={() => setStopping(true)}>
                  Stop this link
                </button>
              </Show>

              <Sheet open={stopping()} onClose={() => setStopping(false)}>
                <div class="fam__approve">
                  <p class="ob__review-title">Stop this link?</p>
                  <p class="fam__sentence">
                    Nobody else can join. Anyone who already joined still gets their share.
                  </p>
                  <Show when={problem()}>
                    <p class="ob__error" role="alert">
                      {problem()}
                    </p>
                  </Show>
                  <button
                    class="ob__confirm ob__confirm--sheet fam__danger-btn"
                    type="button"
                    onClick={() => void stop(to())}
                  >
                    Stop
                  </button>
                  <button class="fam__cancel" type="button" onClick={() => setStopping(false)}>
                    Not now
                  </button>
                </div>
              </Sheet>
            </>
          )}
        </Show>
      </div>
    </main>
  );
}
