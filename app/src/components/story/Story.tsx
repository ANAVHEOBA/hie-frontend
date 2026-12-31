import { For, Show, createSignal, onSettled } from 'solid-js';
import { Portal, type JSX } from '@solidjs/web';
import Coin from './Coin';
import Avatar from '../Avatar';
import './Story.css';

// A short full-screen story that plays the first time someone opens a
// feature. Tap right or left to move, hold to pause. The bar on top is the
// clock: when its animation ends, the next slide starts.

type Slide = { tone: string; title: string; text: string; scene: () => JSX.Element };

const STORIES = {
  family: [
    {
      tone: 'green',
      title: 'Share your wallet',
      text: 'Let family take money when they need it.',
      scene: () => (
        <div class="story__family">
          <Coin face="usdc" />
          <span><Avatar name="Mum" seed="chuks" size={64} /></span>
          <span><Avatar name="Dad" seed="dad" size={56} /></span>
          <span><Avatar name="Sis" seed="jessica_a" size={48} /></span>
        </div>
      ),
    },
    {
      tone: 'blue',
      title: 'Not your keys',
      text: 'They use their own passkey. Never your PIN.',
      scene: () => (
        <div class="story__face">
          <svg viewBox="0 0 24 24">
            <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
            <path d="M8.5 9v1.4M15.5 9v1.4M12 9v4h-1M8.8 15.6c1.8 1.6 4.6 1.6 6.4 0" />
          </svg>
          <span class="story__scan" />
        </div>
      ),
    },
    {
      tone: 'red',
      title: 'It says no for you',
      text: "Past your limit, your wallet refuses. Even Hie can't get past it.",
      scene: () => (
        <div class="story__limit">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="50" />
            <circle class="story__limit-on" cx="60" cy="60" r="50" pathLength="100" />
            <g class="story__lock">
              <path d="M50 57v-7a10 10 0 0 1 20 0v7" />
              <rect x="44" y="56" width="32" height="25" rx="6" />
            </g>
          </svg>
          <span class="story__more">+$1</span>
        </div>
      ),
    },
  ],
  dollars: [
    {
      tone: 'blue',
      title: 'Hold dollars',
      text: 'USDC is a digital dollar, kept in your own wallet.',
      scene: () => <Coin face="usdc" />,
    },
    {
      tone: 'green',
      title: 'Spend naira',
      text: 'Send it to a Nigerian bank when you need it.',
      scene: () => <Coin face="naira" />,
    },
  ],
} satisfies Record<string, Slide[]>;

export type StoryName = keyof typeof STORIES;

const keyOf = (name: StoryName) => `hie-story-${name}`;

export function storySeen(name: StoryName): boolean {
  try {
    return localStorage.getItem(keyOf(name)) === '1';
  } catch {
    return true; // can't remember it, so don't show it every time
  }
}

const HOLD_MS = 250;

export default function Story(props: { name: StoryName; open: boolean; onClose: () => void }) {
  return (
    <Show when={props.open}>
      <Portal>
        <Player slides={STORIES[props.name]} name={props.name} onClose={() => props.onClose()} />
      </Portal>
    </Show>
  );
}

function Player(props: { slides: Slide[]; name: StoryName; onClose: () => void }) {
  const [index, setIndex] = createSignal(0);
  const [held, setHeld] = createSignal(false);
  let root: HTMLDivElement | undefined;
  let pressedAt = 0;

  const last = () => index() === props.slides.length - 1;
  const move = (by: number) =>
    setIndex((i) => Math.min(props.slides.length - 1, Math.max(0, i + by)));

  onSettled(() => {
    try {
      localStorage.setItem(keyOf(props.name), '1');
    } catch {
      /* private browsing */
    }
    const before = document.activeElement;
    root?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  });

  function onKey(event: KeyboardEvent) {
    if (event.key === 'Escape') props.onClose();
    else if (event.key === 'ArrowRight') move(1);
    else if (event.key === 'ArrowLeft') move(-1);
  }

  function release(event: PointerEvent) {
    setHeld(false);
    if (Date.now() - pressedAt > HOLD_MS) return;
    move(event.clientX < window.innerWidth * 0.35 ? -1 : 1);
  }

  return (
    <div
      class={{ story: true, 'story--held': held() }}
      role="dialog"
      aria-modal="true"
      aria-label={props.slides[index()].title}
      tabindex="-1"
      ref={(el) => {
        root = el;
      }}
      onKeyDown={onKey}
      onPointerDown={() => {
        pressedAt = Date.now();
        setHeld(true);
      }}
      onPointerUp={release}
      onPointerCancel={() => setHeld(false)}
    >
      <For each={props.slides}>
        {(slide, i) => (
          <div class={['story__tone', `story__tone--${slide.tone}`, { 'story__tone--on': i() === index() }]} />
        )}
      </For>

      <div class="story__bars" aria-hidden="true">
        <For each={props.slides}>
          {(_, i) => (
            <span class={{ story__bar: true, 'story__bar--done': i() < index(), 'story__bar--on': i() === index() }}>
              <i onAnimationEnd={() => move(1)} />
            </span>
          )}
        </For>
      </div>
      <button
        class="story__close"
        type="button"
        aria-label="Close"
        onPointerDown={(event) => event.stopPropagation()}
        onPointerUp={(event) => event.stopPropagation()}
        onClick={() => props.onClose()}
      >
        ✕
      </button>

      {/* A list of one: a new slide is a new element, so its scene plays from the start. */}
      <For each={[props.slides[index()]]}>
        {(slide) => (
          <div class="story__slide">
            <div class="story__stage">{slide.scene()}</div>
            <h2 class="story__title">
              <For each={slide.title.split(' ')}>
                {(word, i) => <span style={{ 'animation-delay': `${0.15 + i() * 0.07}s` }}>{word} </span>}
              </For>
            </h2>
            <p class="story__text">{slide.text}</p>
          </div>
        )}
      </For>

      <button
        class="story__go"
        type="button"
        onPointerDown={(event) => event.stopPropagation()}
        onPointerUp={(event) => event.stopPropagation()}
        onClick={() => (last() ? props.onClose() : move(1))}
      >
        {last() ? "Let's go" : 'Next'}
      </button>
    </div>
  );
}
