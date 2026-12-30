import { Title } from '@solidjs/meta';
import { createSignal } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import { PhIcon } from '../../components/home/icons';
import SendSheet, { type SendScope } from '../../components/send/SendSheet';
import { withBase } from '../../lib/base';
import './send.css';

// The Send page — Spenda's Transfer screen verbatim: back arrow, centered
// title, three big outlined rail cards (icon circle · title + pill badge ·
// subtitle · chevron). Tapping a card drops into that rail's flow.
const RAILS: {
  scope: SendScope;
  title: string;
  badge?: { text: string; tone: 'free' | 'new' };
  sub: string;
  icon: 'user' | 'bank';
  usdc?: boolean;
}[] = [
  {
    scope: 'user',
    title: 'Hie tag',
    badge: { text: 'No Fee', tone: 'free' },
    sub: 'Send funds to a Hie user',
    icon: 'user',
  },
  {
    scope: 'bank',
    title: 'Bank Account',
    sub: 'Transfer to bank account',
    icon: 'bank',
  },
  {
    scope: 'address',
    title: 'Stablecoins',
    badge: { text: 'New', tone: 'new' },
    sub: 'Send USDC instantly',
    icon: 'bank',
    usdc: true,
  },
];

export default function Send() {
  const navigate = useNavigate();
  const [scope, setScope] = createSignal<SendScope>('user');
  const [open, setOpen] = createSignal(false);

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
          <button
            class="send__card"
            type="button"
            onClick={() => {
              // Bank and Hie tag are full pages (OPay's flow); stablecoins
              // opens its rail sheet until its page lands.
              if (rail.scope === 'bank') navigate(withBase('/send/bank'));
              else if (rail.scope === 'user') navigate(withBase('/send/tag'));
              else {
                setScope(rail.scope);
                setOpen(true);
              }
            }}
          >
            <span class="send__icon">
              {rail.usdc ? (
                <img src={withBase('/icons/usdc.svg')} alt="" width="26" height="26" />
              ) : (
                <PhIcon name={rail.icon} size={20} />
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
          </button>
        ))}
      </div>

      <SendSheet open={open()} scope={scope()} onClose={() => setOpen(false)} />
    </main>
  );
}
