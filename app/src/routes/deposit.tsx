import { Title } from '@solidjs/meta';
import { createSignal, Show } from 'solid-js';
import { renderSVG } from 'uqr';
import Sheet from '../components/Sheet';
import { me, refreshMe, signedIn } from '../lib/me';
import './deposit.css';
import { withBase } from '../lib/base';

// Receive screen copied from Ult's ReceiveQRCodePage (recovered RN
// modules 6914/6920/6923/6925): network selector row -> white QR card
// with the token logo overlaid center -> centered address + copy ->
// deposit warning -> Share. QR 170 with logo tile 56/44, card radius 12
// border 3, selector height 44 radius 8.
const CHAINS = [
  { key: 'stellar', name: 'Stellar', live: true },
  { key: 'base', name: 'Base', live: false },
  { key: 'solana', name: 'Solana', live: false },
];

export default function Deposit() {
  refreshMe();

  const [chain, setChain] = createSignal(CHAINS[0]);
  const [pickerOpen, setPickerOpen] = createSignal(false);
  const [toast, setToast] = createSignal(false);

  const address = () =>
    chain().key === 'stellar' ? (me()?.wallet_contract ?? '') : '';
  // ECC Q: the center logo tile covers part of the code.
  const qr = () =>
    address()
      ? renderSVG(address(), { ecc: 'Q', border: 0, whiteColor: '#fff', blackColor: '#090909' })
      : '';
  const shortAddress = () => {
    const a = address();
    return a.length > 26 ? `${a.slice(0, 12)}…${a.slice(-10)}` : a;
  };

  async function copy() {
    if (!address()) return;
    await navigator.clipboard.writeText(address());
    setToast(true);
    setTimeout(() => setToast(false), 1600);
  }

  async function share() {
    if (!address()) return;
    if (navigator.share) {
      await navigator.share({ text: address() }).catch(() => {});
    } else {
      await copy();
    }
  }

  return (
    <main class="deposit">
      <Title>Receive USDC · Hie</Title>
      <header class="deposit__head">
        <a class="deposit__back" href={withBase('/')} aria-label="Back">
          ‹
        </a>
        <h1 class="deposit__title">Receive USDC</h1>
      </header>

      {/* NetworkSelector: h44 r8 border row — "Network" / chain + arrow */}
      <button class="deposit__network" type="button" onClick={() => setPickerOpen(true)}>
        <span class="deposit__network-label">Network</span>
        <span class="deposit__network-value">
          <img src={withBase(`/chains/${chain().key}.png`)} width="20" height="20" alt="" />
          {chain().name}
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
          </svg>
        </span>
      </button>

      <Show
        when={address()}
        fallback={
          <div class="deposit__empty">
            <Show
              when={signedIn()}
              fallback={
                <p class="deposit__empty-text">
                  <a href="http://localhost:3005/login">Log in</a> to get your
                  deposit address.
                </p>
              }
            >
              <p class="deposit__empty-text">
                Your wallet is still being set up — the address appears here
                the moment it's live.
              </p>
            </Show>
          </div>
        }
      >
        {/* QRCodeSection: white card r12 border 3 p11, logo tile overlay */}
        <div class="deposit__qr-wrap">
          <div class="deposit__qr-card">
            <div class="deposit__qr" innerHTML={qr()} />
            <span class="deposit__qr-logo">
              <img src={withBase('/icons/usdc.svg')} width="44" height="44" alt="" />
            </span>
          </div>
        </div>

        {/* AddressDisplay: centered caption, address + copy icon */}
        <p class="deposit__caption">Your {chain().name} address</p>
        <div class="deposit__address-row">
          <span class="deposit__address">{shortAddress()}</span>
          <button class="deposit__copy-btn" type="button" onClick={() => void copy()} aria-label="Copy address">
            <span class="uicon" style={{ '--uicon': "url('/icons/ult/copy.png')" }} />
          </button>
        </div>

        {/* DepositWarning: centered subtitle + info icon */}
        <p class="deposit__warning">
          Only send USDC on the {chain().name} network to this address
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m1 15h-2v-6h2zm0-8h-2V7h2z"
            />
          </svg>
        </p>

        <button class="deposit__share" type="button" onClick={() => void share()}>
          Share
        </button>
      </Show>

      {/* NetworkSelectorSheet */}
      <Sheet open={pickerOpen()} onClose={() => setPickerOpen(false)}>
        <p class="sheet__caption">Select network</p>
        {CHAINS.map((c) => (
          <button
            class={['sheet__row', { 'sheet__row--soon': !c.live }]}
            type="button"
            onClick={
              c.live
                ? () => {
                    setChain(c);
                    setPickerOpen(false);
                  }
                : undefined
            }
          >
            <img src={withBase(`/chains/${c.key}.png`)} width="36" height="36" alt="" style={{ 'border-radius': '50%' }} />
            <span class="sheet__names">
              <span class="sheet__label">{c.name}</span>
              <Show when={!c.live}>
                <span class="sheet__hint">Coming soon</span>
              </Show>
            </span>
            <Show when={chain().key === c.key}>
              <span class="deposit__picked">✓</span>
            </Show>
          </button>
        ))}
      </Sheet>

      <Show when={toast()}>
        <div class="deposit__toast">Copied to clipboard</div>
      </Show>
    </main>
  );
}
