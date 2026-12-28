import { createSignal } from 'solid-js';
import { Icon } from './icons';
import './ClaimCard.css';

const CHIPS = [
  { code: 'USD', img: '/flags/usd.png' },
  { code: 'USDC', img: '/flags/usdc.png' },
  { code: 'USDT', img: '/flags/usdt.png' },
  { code: 'AED', img: '/flags/aed.png' },
  { code: 'EUR', img: '/flags/eur.png' },
  { code: 'GBP', img: '/flags/gbp.png' },
  { code: 'NGN', img: '/flags/ngn.png' },
];

export default function ClaimCard() {
  const [activeTab, setActiveTab] = createSignal<'quote' | 'compare'>('quote');

  return (
    <div class="global-hero__transfer-inner">
      <div class="global-hero__calculator hero-calc" data-active-tab={activeTab()}>
        <div aria-label="Transfer calculator" class="hero-calc__tabs" role="tablist">
          <button
            class="hero-calc__tab"
            role="tab"
            type="button"
            aria-selected={activeTab() === 'quote'}
            onClick={() => setActiveTab('quote')}
          >
            Rates calculator
          </button>
          <button
            class="hero-calc__tab"
            role="tab"
            type="button"
            aria-selected={activeTab() === 'compare'}
            onClick={() => setActiveTab('compare')}
          >
            Compare rates
          </button>
          <div aria-hidden="true" class="hero-calc__indicator">
            <span>Rates calculator</span>
            <span>Compare rates</span>
          </div>
        </div>

        <div class="hero-calc__body">
          <div class="hero-calc__send">
            <span class="hero-calc__field-label">They send</span>
            <div class="hero-calc__money-row">
              <div class="hero-calc__currency">
                <img alt="" src="/flags/usd.png" />
                <button
                  class="hero-calc__picker-button"
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-label="Send currency: USD"
                >
                  USD
                </button>
              </div>
              <label class="hero-calc__amount">
                <span class="screen-reader-text">Amount to send</span>
                <input
                  autocomplete="off"
                  inputmode="decimal"
                  type="text"
                  value="1000"
                />
                <span class="hero-calc__amount-display" aria-hidden="true">
                  1,000
                </span>
              </label>
            </div>
          </div>

          <div class="hero-calc__rail-row">
            <span>Send via</span>
            <button
              class="hero-calc__picker-button"
              type="button"
              aria-haspopup="listbox"
              aria-expanded="false"
              aria-label="Send via: ACH"
            >
              ACH
            </button>
          </div>

          <div class="hero-calc__rate-pill">
            <Icon name="rate" size={32} />
            <span>1 USD = 1457.55 NGN</span>
          </div>

          <div class="hero-calc__receive">
            <span class="hero-calc__field-label">You receive</span>
            <div class="hero-calc__money-row">
              <div class="hero-calc__currency">
                <img alt="" src="/flags/ngn.png" />
                <button
                  class="hero-calc__picker-button"
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-label="Receive currency: NGN"
                >
                  NGN
                </button>
              </div>
              <strong class="hero-calc__payout">
                1,457,547<span class="hero-calc__payout-fraction">.21</span>
              </strong>
            </div>
          </div>

          <div class="hero-calc__rail-row">
            <span>Receive via</span>
            <span class="hero-calc__single-rail">Local transfer</span>
          </div>

          <div aria-live="polite" class="hero-calc__result" role="status">
            <div class="hero-calc__fee-summary">
              <div class="hero-calc__fee-column">
                <small>ACH fee</small>
                <strong class="hero-calc__free">Free</strong>
              </div>
              <div class="hero-calc__fee-column">
                <small>Local transfer fee</small>
                <strong class="hero-calc__free">Free</strong>
              </div>
              <div class="hero-calc__fee-column">
                <small>Arrives in</small>
                <strong>&lt;&nbsp;1 hours</strong>
              </div>
            </div>
          </div>

          <div class="hero-calc__actions">
            <a class="global-cta__button" href="/">
              <span>Open Hie</span>
              <span class="global-cta__stores">
                <span class="global-cta__store">
                  <Icon name="apple" size={24} />
                </span>
                <span class="global-cta__store">
                  <Icon name="play" size={24} />
                </span>
              </span>
            </a>
          </div>
        </div>
      </div>

      <div class="hero-currencies">
        <p class="hero-currencies__label">Get instantly to your bank account</p>
        <div class="hero-currencies__row">
          <button
            aria-label="Previous currencies"
            class="hero-currencies__arrow"
            type="button"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24">
              <path
                d="M15.75 5.25L8.25 12.75L15.75 20.25"
                fill="none"
                stroke="white"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          <ul
            aria-label="Get instantly to your bank account"
            class="hero-currencies__track"
            tabindex="0"
          >
            {CHIPS.map((c) => (
              <li class="hero-currencies__item">
                <img alt="" src={c.img} />
                {c.code}
              </li>
            ))}
          </ul>
          <button
            aria-label="Next currencies"
            class="hero-currencies__arrow"
            type="button"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24">
              <path
                d="M8.25 20.25L15.75 12.75L8.25 5.25"
                fill="none"
                stroke="white"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
