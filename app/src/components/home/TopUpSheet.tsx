import { createEffect, createSignal, Show } from 'solid-js';
import { renderSVG } from 'uqr';
import Sheet from '../Sheet';
import { me, signedIn } from '../../lib/me';
import './TopUpSheet.css';
import { withBase } from '../../lib/base';

// Ult CryptoDepositPage, 1:1 from the decompiled modules:
// 9673 (page: header pt8 pb12, body gap24, sections gap12),
// 9674 (StepIndicator: badge 24 r32, gap 8),
// 9675 (NetworkTokenSelector: pills h52 r100, icon 28 r6, connector
//   18x27 at margin -5, label captionLg, value bodyMdEmphasized),
// 9676 (AddressCard: r20 overflow-hidden, header h118 brandColor,
//   content p16 gap8, QR 194 ecl H in white p8 r20 tile, badge 56 r16
//   with 40 token icon + 16 r4 network badge at 6/6, warning 13/18,
//   address bodyLgEmphasized maxWidth 250 with slice(0,6)/(6,-6)/(-6),
//   buttons gap 80 text 13/18, divider 1px, info rows 14/18),
// 9672 (layout: qrSize 194, badgeSize 56, tokenIconSize 40).
// Stellar is native; the EVM rows are every CCTP v2 chain the backend
// relays from (one shared deposit address); Solana needs non-EVM key
// infra and stays "Soon".
const CHAINS = [
  { key: 'stellar', name: 'Stellar', group: 'native' },
  { key: 'base', name: 'Base', group: 'evm' },
  { key: 'ethereum', name: 'Ethereum', group: 'evm' },
  { key: 'arbitrum', name: 'Arbitrum', group: 'evm' },
  { key: 'optimism', name: 'OP Mainnet', group: 'evm' },
  { key: 'polygon', name: 'Polygon', group: 'evm' },
  { key: 'avalanchec', name: 'Avalanche', group: 'evm' },
  { key: 'unichain', name: 'Unichain', group: 'evm' },
  { key: 'linea', name: 'Linea', group: 'evm' },
  { key: 'sonic', name: 'Sonic', group: 'evm' },
  { key: 'worldchain', name: 'World Chain', group: 'evm' },
  { key: 'monad', name: 'Monad', group: 'evm' },
  { key: 'sei', name: 'Sei', group: 'evm' },
  { key: 'xdc', name: 'XDC', group: 'evm' },
  { key: 'hyperevm', name: 'HyperEVM', group: 'evm' },
  { key: 'ink', name: 'Ink', group: 'evm' },
  { key: 'plume', name: 'Plume', group: 'evm' },
  { key: 'morph', name: 'Morph', group: 'evm' },
  { key: 'cronos', name: 'Cronos', group: 'evm' },
  { key: 'plasma', name: 'Plasma', group: 'evm' },
  { key: 'xlayer', name: 'X Layer', group: 'evm' },
  { key: 'codex', name: 'Codex', group: 'evm' },
  { key: 'arc', name: 'Arc', group: 'evm' },
  { key: 'edge', name: 'EDGE', group: 'evm' },
  { key: 'pharos', name: 'Pharos', group: 'evm' },
  { key: 'solana', name: 'Solana', group: 'alt' },
  { key: 'sui', name: 'Sui', group: 'alt' },
  { key: 'aptos', name: 'Aptos', group: 'alt' },
  { key: 'injective', name: 'Injective', group: 'evm' },
] as const;

// SelectorConnectorIcon (module 8095): the notch between the pills.
const Connector = () => (
  <svg width="18" height="27" viewBox="0 0 18 27" fill="none" aria-hidden="true">
    <path
      fill="#272727"
      d="m0 0 .227.334C4.469 6.582 13.648 6.663 18 .491V27c-4.533-5.934-13.467-5.934-18 0z"
    />
  </svg>
);

const ChevronDown = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
  </svg>
);

export default function TopUpSheet(props: { open: boolean; onClose: () => void }) {
  const [chain, setChain] = createSignal<(typeof CHAINS)[number]>(CHAINS[0]);
  const [menuOpen, setMenuOpen] = createSignal(false);
  const [toast, setToast] = createSignal('');
  // Personal EVM deposit address — the same address on every CCTP
  // chain; the backend relays arriving USDC to Stellar via Circle CCTP.
  const [evmAddr, setEvmAddr] = createSignal('');
  // Per-user non-EVM deposit addresses: { solana, sui, aptos }.
  const [altAddrs, setAltAddrs] = createSignal<Record<string, string>>({});

  // Solid 2.0 createEffect: pure compute first, side effect second.
  createEffect(
    () => Boolean(props.open && signedIn() && !evmAddr()),
    (shouldFetch) => {
      if (!shouldFetch) return;
      fetch('/wallet/addresses')
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (data?.evm) setEvmAddr(data.evm);
          if (data?.alt) setAltAddrs(data.alt);
        })
        .catch(() => {});
    },
  );

  const isLive = (c: (typeof CHAINS)[number]) =>
    c.group === 'native'
      ? true
      : c.group === 'evm'
        ? Boolean(evmAddr())
        : c.group === 'alt'
          ? Boolean(altAddrs()[c.key])
          : false;

  const address = () =>
    chain().group === 'native'
      ? (me()?.wallet_contract ?? '')
      : chain().group === 'evm'
        ? evmAddr()
        : (altAddrs()[chain().key] ?? '');
  // ecl "H", like their QRCode props.
  const qr = () =>
    address()
      ? renderSVG(address(), { ecc: 'H', border: 0, whiteColor: '#fff', blackColor: '#090909' })
      : '';

  function ping(message: string) {
    setToast(message);
    setTimeout(() => setToast(''), 1600);
  }

  async function copy() {
    if (!address()) return;
    await navigator.clipboard.writeText(address());
    ping('Wallet address copied!');
  }

  function save() {
    const svg = qr();
    if (!svg) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 640;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 640, 640);
      ctx.drawImage(img, 40, 40, 560, 560);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `hie-usdc-${chain().key}.png`;
      a.click();
      ping('QR code saved!');
    };
    img.src = `data:image/svg+xml;base64,${btoa(svg)}`;
  }

  // 889_breakpoints: screenRatio = min(width/375, height/667) — Ult
  // scales the whole UI by the viewport, so a short browser viewport
  // renders proportionally smaller and the modal never scrolls.
  // Web basis: the full-size modal + sheet chrome measures ~760px
  // (card 493 + steps + header + grip), so the viewport must cover
  // that; never upscale past 1.
  const screenRatio = () =>
    typeof window === 'undefined'
      ? 1
      : Math.min(window.innerWidth / 375, window.innerHeight / 760, 1);

  return (
    <>
      <Sheet open={props.open} onClose={props.onClose}>
        <div class="topup" style={{ zoom: String(screenRatio()) }}>
          <header class="topup__head">
            <button class="topup__back" type="button" onClick={props.onClose} aria-label="Close">
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z"
                />
              </svg>
            </button>
            <h2 class="topup__title">Top up with crypto</h2>
          </header>

          <div class="topup__body">
            {/* Section 1 */}
            <section class="topup__section">
              <div class="topup__step">
                <span class="topup__num">1</span>
                Choose a network &amp; token
              </div>

              <div class="topup__fields">
                <div class="topup__selector-wrap">
                  <button
                    class="topup__pill"
                    type="button"
                    onClick={() => setMenuOpen(!menuOpen())}
                  >
                    <img src={withBase(`/chains/${chain().key}.png`)} width="28" height="28" alt="" />
                    <span class="topup__pill-text">
                      <span class="topup__pill-label">Network</span>
                      <span class="topup__pill-value">{chain().name}</span>
                    </span>
                    <ChevronDown />
                  </button>
                </div>
                <div class="topup__connector">
                  <Connector />
                </div>
                <div class="topup__selector-wrap">
                  <button class="topup__pill" type="button">
                    <img src={withBase('/icons/usdc.svg')} width="28" height="28" alt="" />
                    <span class="topup__pill-text">
                      <span class="topup__pill-label">Token</span>
                      <span class="topup__pill-value">USDC</span>
                    </span>
                    <ChevronDown />
                  </button>
                </div>

                <Show when={menuOpen()}>
                  <div class="topup__menu-scrim" onClick={() => setMenuOpen(false)} />
                  <div class="topup__menu">
                    {CHAINS.map((c) => (
                      <button
                        class={['topup__menu-row', { 'topup__menu-row--soon': !isLive(c) }]}
                        type="button"
                        onClick={() => {
                          // Decided inside the handler: live-ness changes
                          // when the address fetch lands after first render.
                          if (!isLive(c)) return;
                          setChain(c);
                          setMenuOpen(false);
                        }}
                      >
                        <img src={withBase(`/chains/${c.key}.png`)} width="24" height="24" alt="" />
                        {c.name}
                        <Show when={!isLive(c)}>
                          <span class="topup__menu-soon">Soon</span>
                        </Show>
                        <Show when={chain().key === c.key}>
                          <svg
                            class="topup__menu-check"
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path
                              fill="currentColor"
                              d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"
                            />
                          </svg>
                        </Show>
                      </button>
                    ))}
                  </div>
                </Show>
              </div>
            </section>

            {/* Section 2 */}
            <section class="topup__section">
              <div class="topup__step">
                <span class="topup__num">2</span>
                Deposit crypto
              </div>

              <Show
                when={address()}
                fallback={
                  <p class="topup__pending">
                    <Show
                      when={signedIn()}
                      fallback={
                        <>
                          <a href="http://localhost:3005/login">Log in</a> to
                          get your deposit address.
                        </>
                      }
                    >
                      Your wallet is still being set up — the address appears
                      here the moment it's live.
                    </Show>
                  </p>
                }
              >
                <div class="topup__card">
                  <div class="topup__card-header" />
                  <div class="topup__content">
                    <div class="topup__qr-section">
                      <div class="topup__qr-wrapper">
                        <div class="topup__qr" innerHTML={qr()} />
                        <div class="topup__badge-container">
                          <span class="topup__badge">
                            <img src={withBase('/icons/usdc.svg')} width="40" height="40" alt="" />
                            <span class="topup__network-badge">
                              <img
                                src={withBase(`/chains/${chain().key}.png`)}
                                width="16"
                                height="16"
                                alt=""
                              />
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div class="topup__warning">
                      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="currentColor"
                          d="M1 21h22L12 2zm12-3h-2v-2h2zm0-4h-2v-4h2z"
                        />
                      </svg>
                      <p>
                        <strong>Only USDC on {chain().name}.</strong> Other
                        tokens won't arrive. Swap them to USDC in your wallet
                        first.
                      </p>
                    </div>

                    <div class="topup__address-container">
                      <p class="topup__address">
                        <b>{address().slice(0, 6)}</b>
                        {address().slice(6, -6)}
                        <b>{address().slice(-6)}</b>
                      </p>
                    </div>

                    <div class="topup__button-group">
                      <button class="topup__button" type="button" onClick={() => void copy()}>
                        <span class="uicon" style={{ '--uicon': "url('/icons/ult/copy.png')" }} />
                        Copy
                      </button>
                      <button class="topup__button" type="button" onClick={save}>
                        <span class="uicon" style={{ '--uicon': "url('/icons/ult/receive.png')" }} />
                        Save
                      </button>
                    </div>

                    <div class="topup__divider" />

                    <div class="topup__info-row">
                      <span class="topup__info-label">Est. receive time</span>
                      <span class="topup__info-value">
                        {chain().group === 'native'
                          ? '< 1 min'
                          : chain().group === 'evm'
                            ? '< 2 min'
                            : '< 5 min'}
                      </span>
                    </div>
                    <div class="topup__info-row">
                      <span class="topup__info-label">Minimum deposit</span>
                      <span class="topup__info-value">1 USDC</span>
                    </div>
                  </div>
                </div>
              </Show>
            </section>
          </div>
        </div>
      </Sheet>

      <Show when={toast()}>
        <div class="topup__toast">{toast()}</div>
      </Show>
    </>
  );
}
