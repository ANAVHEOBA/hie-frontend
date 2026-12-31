import { For, Show, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { PhIcon, type IconName } from '../../components/home/icons';
import { GivingRow, ReceivingCard } from '../../components/family/rows';
import { FAMILY_PAGE, family, loadRate, watchFamily } from '../../lib/family';
import Story, { storySeen } from '../../components/story/Story';
import { splashGone } from '../../lib/splash';
import { withBase } from '../../lib/base';
import '../send/bank.css';
import '../../components/family/family.css';

const MAX_PEOPLE = 5;

const POINTS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'user', title: 'Their own passkey', text: 'You never share yours, or your PIN.' },
  {
    icon: 'chart-line-up',
    title: 'A limit your wallet keeps',
    text: 'It lives on the blockchain, so even Hie cannot go past it.',
  },
  { icon: 'pause-circle', title: 'Stop it anytime', text: 'Pause or remove someone in seconds.' },
];

export default function FamilyHome() {
  const [story, setStory] = createSignal(false);
  onSettled(() => {
    loadRate();
    if (!storySeen('family')) void splashGone().then(() => setStory(true));
    return watchFamily();
  });
  const giving = () => family()?.giving ?? [];
  const receiving = () => family()?.receiving ?? [];

  return (
    <main class="ob fam">
      <Title>Family · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <a class="ob__back" href={withBase('/')} aria-label="Back">
            ‹
          </a>
          <h1 class="ob__bar-title">Family</h1>
        </header>

        <Show when={receiving().length > 0}>
          <h2 class="fam__caption">You can take from</h2>
          <For each={receiving()} keyed={false}>
            {(link) => <ReceivingCard link={link()} />}
          </For>
        </Show>

        <Show
          when={giving().length > 0}
          fallback={
            <section class="fam__hero">
              <span class="fam__hero-ic">
                <PhIcon name="users-three" size={40} />
              </span>
              <h2 class="fam__hero-title">Share your wallet, not your keys</h2>
              <p class="fam__hero-text">
                Let someone you trust take money when they need it, up to a limit you set.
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
              <button class="fam__how" type="button" onClick={() => setStory(true)}>
                ▶ See how it works
              </button>
            </section>
          }
        >
          <h2 class="fam__caption">Can take from you</h2>
          <div class="fam__list">
            <For each={giving()} keyed={false}>
              {(link) => <GivingRow link={link()} />}
            </For>
          </div>
        </Show>

        <Show
          when={giving().length < MAX_PEOPLE}
          fallback={<p class="fam__foot">You have added the most people you can.</p>}
        >
          <a class="ob__confirm fam__link-btn" href={withBase(`${FAMILY_PAGE}/add`)}>
            Add someone
          </a>
        </Show>
      </div>
      <Story name="family" open={story()} onClose={() => setStory(false)} />
    </main>
  );
}
