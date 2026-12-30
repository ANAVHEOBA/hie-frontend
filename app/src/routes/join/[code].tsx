import { Match, Show, Switch, createEffect, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { useParams } from '@solidjs/router';
import Avatar from '../../components/Avatar';
import { OutcomeMark } from '../../components/send/parts';
import { inNaira, loadRate, usd } from '../../lib/family';
import {
  SPLIT_PAGE,
  joinSplit,
  lookAtSplit,
  rememberJoin,
  type SharedSplit,
} from '../../lib/split';
import { refreshBalance } from '../../lib/balance';
import { me, refreshMe, signedIn } from '../../lib/me';
import { TransferApiError } from '../../lib/transfers';
import { withBase } from '../../lib/base';
import '../send/bank.css';
import '../../components/family/family.css';
import '../../components/split/split.css';

// Where a shared link lands: who is sharing, what I get, one button. It shows
// before signing in, so people know why they would.

const CLOSED: Record<Exclude<SharedSplit['state'], 'open'>, { title: string; text: string }> = {
  full: { title: 'All taken', text: 'Everyone this was for has already joined.' },
  expired: { title: 'This link has ended', text: 'Ask for a new one.' },
  cancelled: { title: 'This link was stopped', text: 'Its owner is no longer sharing it.' },
};

export default function Join() {
  const params = useParams();
  const code = () => params.code ?? '';
  const [split, setSplit] = createSignal<SharedSplit | undefined>(undefined);
  const [problem, setProblem] = createSignal('');
  const [missing, setMissing] = createSignal(false);
  // Waiting for the server, or for a new wallet to be ready.
  const [joining, setJoining] = createSignal(false);

  async function look() {
    try {
      setSplit(await lookAtSplit(code()));
      setProblem('');
    } catch (error) {
      if (error instanceof TransferApiError && error.code === 'transfer_not_found') setMissing(true);
      else if (!split()) setProblem("We couldn't load this. Check your connection.");
    }
  }

  onSettled(() => {
    loadRate();
    void look();
    // Follows my share until it lands, and the places left before that.
    const timer = setInterval(() => {
      if (!document.hidden && !missing() && split()?.my_share !== 'sent') void look();
      if (joining() && !me()?.wallet_contract) refreshMe();
    }, 2000);
    return () => clearInterval(timer);
  });

  // Signing in changes what this page knows about me.
  createEffect(
    () => signedIn(),
    (live) => {
      if (live) void look();
    },
  );
  createEffect(
    () => split()?.my_share === 'sent',
    (landed) => {
      if (landed) void refreshBalance();
    },
  );
  // A brand-new wallet takes a few seconds; then this carries on by itself.
  createEffect(
    () => joining() && Boolean(me()?.wallet_contract),
    (ready) => {
      if (ready) void join();
    },
  );

  async function join() {
    setProblem('');
    try {
      setSplit(await joinSplit(code()));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Try again.');
      void look();
    }
    setJoining(false);
  }

  function signUp() {
    rememberJoin(code());
    window.location.assign(import.meta.env.DEV ? 'http://localhost:3005/login' : '/login');
  }

  const owner = () => (split()?.owner_tag ? `@${split()!.owner_tag}` : 'A Hie user');
  const share = () => usd(split()?.share_usdc ?? 0);
  const closed = () => {
    const state = split()?.state;
    return state && state !== 'open' ? CLOSED[state] : undefined;
  };

  return (
    <main class={['ob fam', { 'spl-visitor': signedIn() === false }]}>
      <Title>Join · Hie</Title>
      <div class="ob__inner">
        <Show
          when={split()}
          fallback={
            <section class="spl-join">
              <p class="spl-join__who" role="status">
                {missing() ? "This link doesn't work. Check you have all of it." : problem() || 'Loading…'}
              </p>
            </section>
          }
        >
          {(to) => (
            <section class="spl-join">
              <Switch>
                <Match when={to().my_share}>
                  <OutcomeMark kind={to().my_share === 'sent' ? 'sent' : 'checking'} />
                  <p class="spl-join__amount">{share()}</p>
                  <p class="spl-join__note" role="status">
                    {to().my_share === 'sent' ? "It's in your wallet" : "You're in"}
                  </p>
                  <p class="spl-join__who">
                    {to().my_share === 'sent'
                      ? `From ${owner()}`
                      : `Your share is on its way from ${owner()}. You can close this page.`}
                  </p>
                  <a class="ob__confirm" href={withBase('/')}>
                    Go to my wallet
                  </a>
                </Match>
                <Match when={closed()}>
                  {(why) => (
                    <>
                      <Avatar name={to().owner_tag ?? 'H'} seed={to().owner_tag ?? ''} size={72} />
                      <p class="spl-join__note">{why().title}</p>
                      <p class="spl-join__who">{why().text}</p>
                      <a class="ob__confirm" href={withBase('/')}>
                        Open Hie
                      </a>
                    </>
                  )}
                </Match>
                <Match when={true}>
                  <Avatar name={to().owner_tag ?? 'H'} seed={to().owner_tag ?? ''} size={72} />
                  <p class="spl-join__who">{owner()} is sharing money</p>
                  <Show when={to().reference}>
                    <p class="spl-join__note">{to().reference}</p>
                  </Show>
                  <p class="spl-join__amount">{share()}</p>
                  <p class="fam__sub">{inNaira(Number(to().share_usdc)) || ' '}</p>
                  <div class="spl-join__places">
                    <div class="fam__bar">
                      <span style={{ width: `${(100 * to().joined) / to().people}%` }} />
                    </div>
                    <p class="fam__sub">
                      {to().joined} of {to().people} joined
                    </p>
                  </div>
                  <Show when={problem()}>
                    <p class="ob__error" role="alert">
                      {problem()}
                    </p>
                  </Show>
                  <Show
                    when={!to().mine}
                    fallback={
                      <a class="ob__confirm" href={withBase(SPLIT_PAGE)}>
                        This is your link
                      </a>
                    }
                  >
                    <button
                      class="ob__confirm"
                      type="button"
                      disabled={joining() || signedIn() === undefined}
                      onClick={() => (signedIn() ? setJoining(true) : signUp())}
                    >
                      {joining()
                        ? me()?.wallet_contract
                          ? 'Joining…'
                          : 'Getting your wallet ready…'
                        : signedIn() === false
                          ? `Sign up to get ${share()}`
                          : `Get ${share()}`}
                    </button>
                    <p class="fam__foot">Free. One share per person.</p>
                  </Show>
                </Match>
              </Switch>
            </section>
          )}
        </Show>
      </div>
    </main>
  );
}
