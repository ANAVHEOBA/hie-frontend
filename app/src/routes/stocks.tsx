import { Title } from '@solidjs/meta';
import { PhIcon } from '../components/home/icons';
import { MARKET, money } from '../lib/market';
import './stocks.css';
import { withBase } from '../lib/base';

// Stocks — tokenized equities (xStocks model): 1 token = 1 share,
// fractional from $1, bought with the wallet's USDC and held by the
// same passkey. No brokerage account; trades around the clock.

export default function Stocks() {
  return (
    <main class="stocks">
      <Title>Stocks · Hie</Title>
      <header class="stocks__head">
        <h1 class="stocks__title">Stocks</h1>
        <p class="stocks__sub">
          Tokenized stocks — own any stock from $1, settled in USDC, held
          by your passkey. Open 24/7.
        </p>
      </header>

      <section class="stocks__section" aria-label="Your stocks">
        <h2 class="stocks__label">Your stocks</h2>
        <div class="stocks__card stocks__empty">
          <span class="stocks__empty-icon">
            <PhIcon name="chart-line-up" size={26} />
          </span>
          <p class="stocks__empty-text">You don't own any stocks yet</p>
          <p class="stocks__empty-hint">
            Buy a piece of any company below with your USDC balance.
          </p>
        </div>
      </section>

      <section class="stocks__section" aria-label="Market">
        <h2 class="stocks__label">Market</h2>
        <div class="stocks__card">
          {MARKET.map((stock) => (
            <button class="stocks__row" type="button">
              <img
                class="stocks__logo"
                src={withBase(`/stocks/${stock.ticker}.png`)}
                width="36"
                height="36"
                alt=""
              />
              <span class="stocks__names">
                <span class="stocks__ticker">{stock.ticker}</span>
                <span class="stocks__company">{stock.name}</span>
              </span>
              <span class="stocks__numbers">
                <span class="stocks__price">{money(stock.price)}</span>
                <span
                  class={[
                    'stocks__change',
                    stock.change >= 0
                      ? 'stocks__change--up'
                      : 'stocks__change--down',
                  ]}
                >
                  {stock.change >= 0 ? '▲' : '▼'}{' '}
                  {Math.abs(stock.change).toFixed(2)}%
                </span>
              </span>
              <span class="stocks__buy">Buy</span>
            </button>
          ))}
        </div>
        <p class="stocks__note">Demo prices — live feed coming.</p>
      </section>
    </main>
  );
}
