import { For, Show, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { PhIcon, type IconName } from '../../components/home/icons';
import { usd } from '../../lib/family';
import { SPLIT_PAGE, STATE_WORDS, listSplits, type SplitLink } from '../../lib/split';
import { withBase } from '../../lib/base';
import '../send/bank.css';
import '../../components/family/family.css';
import '../../components/split/split.css';

const POINTS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'users-three', title: 'Choose how many people', text: 'Everyone gets the same share.' },
  {
    icon: 'paper-plane-tilt',
    title: 'Share one link',
    text: 'In a group chat, or anywhere. New people can sign up from it.',
  },
  {
    icon: 'hand-coins',
    title: 'Money leaves only when someone joins',
    text: 'If nobody does, it never left your wallet.',
  },
];

export default function Splits() {
  const [links, setLinks] = createSignal<SplitLink[] | undefined>(undefined);
  const [problem, setProblem] = createSignal('');

  onSettled(() => {
    listSplits().then(setLinks, () => setProblem("We couldn't load your links. Try again soon."));
  });

  return (
    <main class="ob fam">
      <Title>Split Pay · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <a class="ob__back" href={withBase('/')} aria-label="Back">
            ‹
          </a>
          <h1 class="ob__bar-title">Split Pay</h1>
        </header>

        <Show
          when={links()?.length}
          fallback={
            <section class="fam__hero">
              <span class="fam__hero-ic">
                <PhIcon name="arrows-split" size={40} />
              </span>
              <h2 class="fam__hero-title">One link, everyone gets a share</h2>
              <p class="fam__hero-text">
                Put $50 on a link for 10 people, and the first 10 to join get $5 each.
              </p>
              <ul class="fam__points">
                <For each={POINTS}>
                  {(point) => (
                    <li>
                      <span class="fam__point-ic">
                        <PhIcon name={point.icon} size={20} />
                      </span>
                      <span class="fam__names">
                        <span class="fam__name">{point.title}</span>
                        <span class="fam__sub">{point.text}</span>
                      </span>
                    </li>
                  )}
                </For>
              </ul>
            </section>
          }
        >
          <h2 class="fam__caption">Your links</h2>
          <div class="fam__list">
            <For each={links()}>
              {(link) => (
                <a class="fam__row" href={withBase(`${SPLIT_PAGE}/${link.id}`)}>
                  <span class="fam__names">
                    <span class="fam__line">
                      <span class="fam__name">{link.reference || `${usd(link.total_usdc)} split`}</span>
                      <span class={['spl__state', `spl__state--${link.state}`]}>
                        {STATE_WORDS[link.state]}
                      </span>
                    </span>
                    <span class="fam__sub">
                      {usd(link.share_usdc)} each · {link.joined} of {link.people} joined
                    </span>
                  </span>
                  <span class="fam__chev" aria-hidden="true">
                    ›
                  </span>
                </a>
              )}
            </For>
          </div>
        </Show>
        <Show when={problem()}>
          <p class="fam__foot" role="alert">
            {problem()}
          </p>
        </Show>
        <a class="ob__confirm fam__link-btn" href={withBase(`${SPLIT_PAGE}/new`)}>
          Create a link
        </a>
      </div>
    </main>
  );
}
