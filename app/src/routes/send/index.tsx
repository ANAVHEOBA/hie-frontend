import { For } from 'solid-js';
import { Title } from '@solidjs/meta';
import { PhIcon } from '../../components/home/icons';
import PeopleRow from '../../components/people/PeopleRow';
import { withBase } from '../../lib/base';
import './send.css';

// Who are you paying? People first, then each way of sending.
const RAILS: {
  href: string;
  title: string;
  badge?: string;
  sub: string;
  tone: 'green' | 'blue' | 'violet';
  icon?: 'user' | 'bank';
}[] = [
  { href: '/send/tag', title: 'Hie tag', badge: 'Free', sub: 'To anyone on Hie, in seconds', tone: 'green', icon: 'user' },
  { href: '/send/bank', title: 'Bank account', sub: 'They get naira in their bank', tone: 'violet', icon: 'bank' },
  { href: '/send/wallet', title: 'Crypto wallet', sub: 'USDC to any Stellar address', tone: 'blue' },
];

export default function Send() {
  return (
    <main class="send">
      <Title>Send · Hie</Title>
      <header class="send__head">
        <a class="send__back" href={withBase('/')} aria-label="Back">
          ‹
        </a>
        <h1 class="send__title">Send money</h1>
      </header>

      <PeopleRow title="Send again" />

      <h2 class="send__label">Send to</h2>
      <div class="send__rails">
        <For each={RAILS}>
          {(rail) => (
            <a class="send__card" href={withBase(rail.href)}>
              <span class={`send__icon send__icon--${rail.tone}`}>
                {rail.icon ? (
                  <PhIcon name={rail.icon} size={22} />
                ) : (
                  <img src={withBase('/icons/usdc.svg')} alt="" width="48" height="48" />
                )}
              </span>
              <span class="send__names">
                <span class="send__row-title">
                  {rail.title}
                  {rail.badge && <span class="send__badge send__badge--free">{rail.badge}</span>}
                </span>
                <span class="send__sub">{rail.sub}</span>
              </span>
              <span class="send__chevron" />
            </a>
          )}
        </For>
      </div>
    </main>
  );
}
