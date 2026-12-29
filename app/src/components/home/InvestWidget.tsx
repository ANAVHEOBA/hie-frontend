import { MARKET, money } from '../../lib/market';
import './InvestWidget.css';
import { withBase } from '../../lib/base';

// Invest teaser — Revolut's watchlist widget: three tickers and the
// door to the full Stocks screen.

export default function InvestWidget() {
  return (
    <section class="invest" aria-label="Invest">
      <div class="invest__head">
        <h2 class="invest__title">Invest</h2>
        <a class="invest__all" href={withBase('/stocks')}>
          Stocks
        </a>
      </div>
      <div class="invest__card">
        {MARKET.slice(0, 3).map((stock) => (
          <a class="invest__row" href={withBase('/stocks')}>
            <img
              class="invest__logo"
              src={withBase(`/stocks/${stock.ticker}.png`)}
              width="36"
              height="36"
              alt=""
            />
            <span class="invest__names">
              <span class="invest__ticker">{stock.ticker}</span>
              <span class="invest__company">{stock.name}</span>
            </span>
            <span class="invest__numbers">
              <span class="invest__price">{money(stock.price)}</span>
              <span
                class={[
                  'invest__change',
                  stock.change >= 0 ? 'invest__change--up' : 'invest__change--down',
                ]}
              >
                {stock.change >= 0 ? '▲' : '▼'} {Math.abs(stock.change).toFixed(2)}%
              </span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
