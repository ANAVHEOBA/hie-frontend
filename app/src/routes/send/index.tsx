import { Title } from '@solidjs/meta';
import { PhIcon } from '../../components/home/icons';
import { withBase } from '../../lib/base';
import './send.css';

// Who are you paying? Each way of sending is its own page.
const RAILS: {
  href: string;
  title: string;
  badge?: { text: string; tone: 'free' | 'new' };
  sub: string;
  icon?: 'user' | 'bank';
}[] = [
  {
    href: '/send/tag',
    title: 'Hie tag',
    badge: { text: 'No Fee', tone: 'free' },
    sub: 'Send funds to a Hie user',
    icon: 'user',
  },
  { href: '/send/bank', title: 'Bank Account', sub: 'Transfer to bank account', icon: 'bank' },
  {
    href: '/send/wallet',
    title: 'Crypto wallet',
    badge: { text: 'New', tone: 'new' },
    sub: 'USDC to a Stellar address',
  },
];

export default function Send() {
  return (
    <main class="send">
      <Title>Send · Hie</Title>
      <header class="send__head">
        <a class="send__back" href={withBase('/')} aria-label="Back">
          ←
        </a>
        <h1 class="send__title">Send</h1>
      </header>

      <div class="send__rails">
        {RAILS.map((rail) => (
          <a class="send__card" href={withBase(rail.href)}>
            <span class="send__icon">
              {rail.icon ? (
                <PhIcon name={rail.icon} size={20} />
              ) : (
                <img src={withBase('/icons/usdc.svg')} alt="" width="26" height="26" />
              )}
            </span>
            <span class="send__names">
              <span class="send__row-title">
                {rail.title}
                {rail.badge && (
                  <span class={`send__badge send__badge--${rail.badge.tone}`}>
                    {rail.badge.text}
                  </span>
                )}
              </span>
              <span class="send__sub">{rail.sub}</span>
            </span>
            <span class="send__chevron">›</span>
          </a>
        ))}
      </div>
    </main>
  );
}
