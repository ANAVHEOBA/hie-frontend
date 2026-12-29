import './AssetsSection.css';
import { withBase } from '../../lib/base';

// "Your assets" — one row per chain, selling the multi-chain story at a
// glance. Amounts are zeros until the wallet deploy + chain balance query
// is wired. Colored chain logos from the TrustWallet assets repo; the
// three live chains (Stellar, Base, Solana) lead the list.
export const ASSETS = [
  { key: 'stellar', chain: 'Stellar' },
  { key: 'base', chain: 'Base' },
  { key: 'solana', chain: 'Solana' },
  { key: 'ethereum', chain: 'Ethereum' },
  { key: 'polygon', chain: 'Polygon' },
  { key: 'arbitrum', chain: 'Arbitrum' },
  { key: 'optimism', chain: 'Optimism' },
  { key: 'avalanchec', chain: 'Avalanche' },
  { key: 'smartchain', chain: 'BNB Chain' },
  { key: 'tron', chain: 'Tron' },
];

// Revolut widget grammar: on home it's a teaser (first `limit` rows +
// "All assets →"); the full list lives on /assets.
export default function AssetsSection(props: { limit?: number }) {
  const shown = () => (props.limit ? ASSETS.slice(0, props.limit) : ASSETS);

  return (
    <section class="assets" aria-label="Your assets">
      <div class="assets__head">
        <h2 class="assets__title">Your assets</h2>
      </div>
      <div class="assets__card">
        {shown().map((asset) => (
          <button class="assets__row" type="button">
            <span class="assets__mark">
              <img src={withBase(`/chains/${asset.key}.png`)} width="36" height="36" alt="" />
            </span>
            <span class="assets__names">
              <span class="assets__symbol">USDC</span>
              <span class="assets__chain">{asset.chain}</span>
            </span>
            <span class="assets__amounts">
              <span class="assets__fiat">$0.00</span>
              <span class="assets__qty">0 USDC</span>
            </span>
          </button>
        ))}
        {props.limit && (
          <a class="assets__all" href={withBase('/assets')}>
            All assets
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M10,6L8.59,7.41 13.17,12l-4.58,4.59L10,18l6,-6z"
              />
            </svg>
          </a>
        )}
      </div>
    </section>
  );
}
