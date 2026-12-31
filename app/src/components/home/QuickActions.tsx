import { createSignal } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import Sheet from '../Sheet';
import TopUpSheet from './TopUpSheet';
import BankTransferSheet from '../deposit/BankTransferSheet';
import Story, { storySeen } from '../story/Story';
import { PhIcon, type IconName } from './icons';
import './actions.css';
import { withBase } from '../../lib/base';

// Round action row — Revolut's order: Add money leads, then Send, then
// More, with Family where they have Request.
const ACTIONS: { key: string; label: string; icon: IconName }[] = [
  { key: 'add', label: 'Add money', icon: 'plus' },
  { key: 'send', label: 'Send', icon: 'paper-plane-tilt' },
  { key: 'family', label: 'Family', icon: 'users-three' },
  { key: 'more', label: 'More', icon: 'dots-three' },
];

// Behind More. Only what works today.
const SERVICES: { label: string; hint: string; icon: IconName; page: string }[] = [
  {
    label: 'Split Pay',
    hint: 'One link, everyone who joins gets a share',
    icon: 'arrows-split',
    page: '/split',
  },
  { label: 'Earn', hint: 'Let your dollars grow', icon: 'chart-line-up', page: '/savings' },
  { label: 'Receive', hint: 'Show your wallet code', icon: 'hand-coins', page: '/deposit' },
  { label: 'Your money', hint: 'Everything you have in Hie', icon: 'squares-four', page: '/assets' },
];

export default function QuickActions() {
  const [sheetOpen, setSheetOpen] = createSignal(false);
  const [addOpen, setAddOpen] = createSignal(false);
  const [topUpOpen, setTopUpOpen] = createSignal(false);
  const [bankOpen, setBankOpen] = createSignal(false);
  const [storyOpen, setStoryOpen] = createSignal(false);
  const navigate = useNavigate();
  const close = () => setSheetOpen(false);

  const handlers: Record<string, (() => void) | undefined> = {
    more: () => setSheetOpen(true),
    add: () => setAddOpen(true),
    send: () => navigate(withBase('/send')),
    family: () => navigate(withBase('/my-family')),
  };

  return (
    <section class="actions" aria-label="Quick actions">
      <div class="actions__card actions__card--bare">
        {ACTIONS.map((action) => (
          <button
            class="actions__item"
            type="button"
            onClick={handlers[action.key]}
          >
            <span class="actions__tile">
              <PhIcon name={action.icon} />
            </span>
            <span class="actions__label">{action.label}</span>
          </button>
        ))}
      </div>

      {/* Add money — method picker. Deposit works today (the wallet is
          a USDC address on every chain), and so does naira by bank. */}
      <Sheet open={addOpen()} onClose={() => setAddOpen(false)}>
        <button
          class="sheet__row"
          type="button"
          onClick={() => {
            setAddOpen(false);
            // The first time, a short story about dollars comes before it.
            if (storySeen('dollars')) setTopUpOpen(true);
            else setStoryOpen(true);
          }}
        >
          <img src={withBase('/icons/usdc.svg')} width="40" height="40" alt="" />
          <span class="sheet__names">
            <span class="sheet__label">Deposit USDC</span>
            <span class="sheet__hint">Send USDC from any chain or wallet</span>
          </span>
        </button>
        <button
          class="sheet__row"
          type="button"
          onClick={() => {
            setAddOpen(false);
            setBankOpen(true);
          }}
        >
          <span class="sheet__tile">
            <PhIcon name="bank" />
          </span>
          <span class="sheet__names">
            <span class="sheet__label">Bank transfer</span>
            <span class="sheet__hint">Send naira, receive USDC · instant</span>
          </span>
        </button>
      </Sheet>

      <Sheet open={sheetOpen()} onClose={close}>
        {SERVICES.map((service) => (
          <button
            class="sheet__row"
            type="button"
            onClick={() => {
              close();
              navigate(withBase(service.page));
            }}
          >
            <span class="sheet__tile">
              <PhIcon name={service.icon} />
            </span>
            <span class="sheet__names">
              <span class="sheet__label">{service.label}</span>
              <span class="sheet__hint">{service.hint}</span>
            </span>
          </button>
        ))}
      </Sheet>

      <Story
        name="dollars"
        open={storyOpen()}
        onClose={() => {
          setStoryOpen(false);
          setTopUpOpen(true);
        }}
      />
      <TopUpSheet open={topUpOpen()} onClose={() => setTopUpOpen(false)} />
      <BankTransferSheet open={bankOpen()} onClose={() => setBankOpen(false)} />
    </section>
  );
}
