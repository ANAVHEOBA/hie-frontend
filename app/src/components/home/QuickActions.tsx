import { createSignal } from 'solid-js';
import Sheet from '../Sheet';
import TopUpSheet from './TopUpSheet';
import BankTransferSheet from '../deposit/BankTransferSheet';
import SendSheet from '../send/SendSheet';
import { kyc, setKycSheetOpen } from '../../lib/kyc';
import { PhIcon, type IconName } from './icons';
import './actions.css';
import { withBase } from '../../lib/base';

// Round action row — Revolut's exact set and order: Add money leads,
// then the payment verbs, then More. Swap and Withdraw live in the More
// bottom sheet, keeping the row at four.
const ACTIONS: { key: string; label: string; icon: IconName }[] = [
  { key: 'add', label: 'Add money', icon: 'plus' },
  { key: 'send', label: 'Send', icon: 'paper-plane-tilt' },
  { key: 'request', label: 'Request', icon: 'hand-coins' },
  { key: 'more', label: 'More', icon: 'dots-three' },
];

const SHEET: { key: string; label: string; hint: string; icon: IconName }[] = [
  { key: 'swap', label: 'Swap', hint: 'Move value between chains', icon: 'arrows-left-right' },
  { key: 'withdraw', label: 'Withdraw', hint: 'Cash out to a bank', icon: 'bank' },
];

// The hub: everything that used to be the home services grid lives
// behind More now (Revolut keeps home a summary, not a catalog).
const SERVICES: { key: string; label: string; icon: IconName }[] = [
  { key: 'split', label: 'Split Pay', icon: 'arrows-split' },
  { key: 'agent', label: 'AI Agent', icon: 'robot' },
  { key: 'airtime', label: 'Airtime', icon: 'phone-call' },
  { key: 'data', label: 'Data', icon: 'wifi-high' },
  { key: 'betting', label: 'Betting', icon: 'soccer-ball' },
  { key: 'tv', label: 'TV', icon: 'television-simple' },
];

export default function QuickActions() {
  const [sheetOpen, setSheetOpen] = createSignal(false);
  const [addOpen, setAddOpen] = createSignal(false);
  const [topUpOpen, setTopUpOpen] = createSignal(false);
  const [bankOpen, setBankOpen] = createSignal(false);
  // One Send flow, two doors (OPay's dispatch shell): "send" opens the rail
  // chooser, "withdraw" deep-links into the bank rail of the same sheet.
  const [sendScope, setSendScope] = createSignal<'all' | 'bank'>('all');
  const [sendOpen, setSendOpen] = createSignal(false);
  const close = () => setSheetOpen(false);

  const handlers: Record<string, (() => void) | undefined> = {
    more: () => setSheetOpen(true),
    add: () => setAddOpen(true),
    send: () => {
      setSendScope('all');
      setSendOpen(true);
    },
  };

  // OPay's before-checker, mirrored client-side: money moves below the
  // required tier are intercepted with the KYC sheet. The server enforces
  // the same gate (require_tier -> kyc_upgrade_required) regardless.
  const sheetHandlers: Record<string, (() => void) | undefined> = {
    withdraw: () => {
      close();
      if (kyc() && !kyc()?.verified) setKycSheetOpen(true);
      else {
        setSendScope('bank');
        setSendOpen(true);
      }
    },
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
          a USDC address on every chain, and USDC is Circle-issued);
          card and bank ramps arrive on Circle rails later. */}
      <Sheet open={addOpen()} onClose={() => setAddOpen(false)}>
        <button
          class="sheet__row"
          type="button"
          onClick={() => {
            setAddOpen(false);
            setTopUpOpen(true);
          }}
        >
          <img src={withBase('/icons/usdc.svg')} width="40" height="40" alt="" />
          <span class="sheet__names">
            <span class="sheet__label">Deposit USDC</span>
            <span class="sheet__hint">Send USDC from any chain or wallet</span>
          </span>
        </button>
        <button class="sheet__row sheet__row--soon" type="button">
          <span class="sheet__tile">
            <PhIcon name="credit-card" />
          </span>
          <span class="sheet__names">
            <span class="sheet__label">Buy with card</span>
            <span class="sheet__hint">Powered by Circle · coming soon</span>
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
        {SHEET.map((item) => (
          <button
            class="sheet__row"
            type="button"
            onClick={() => (sheetHandlers[item.key] ?? close)()}
          >
            <span class="sheet__tile">
              <PhIcon name={item.icon} />
            </span>
            <span class="sheet__names">
              <span class="sheet__label">{item.label}</span>
              <span class="sheet__hint">{item.hint}</span>
            </span>
          </button>
        ))}
        <p class="sheet__caption">Services</p>
        <div class="sheet__grid">
          {SERVICES.map((service) => (
            <button class="sheet__service" type="button" onClick={close}>
              <span class="sheet__tile">
                <PhIcon name={service.icon} />
              </span>
              <span class="sheet__service-label">{service.label}</span>
            </button>
          ))}
        </div>
      </Sheet>

      <TopUpSheet open={topUpOpen()} onClose={() => setTopUpOpen(false)} />
      <BankTransferSheet open={bankOpen()} onClose={() => setBankOpen(false)} />
      <SendSheet open={sendOpen()} scope={sendScope()} onClose={() => setSendOpen(false)} />
    </section>
  );
}
