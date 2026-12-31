import { createSignal, onSettled } from 'solid-js';
import { Icon } from './icons';
import './ClaimCard.css';

const naira = new Intl.NumberFormat('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dollars = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** Digits and one dot, two decimals, up to 7 figures. */
function cleanAmount(text: string): string {
  const [whole = '', ...rest] = text.replace(/[^\d.]/g, '').split('.');
  const kept = whole.replace(/^0+(?=\d)/, '').slice(0, 7);
  return rest.length ? `${kept || '0'}.${rest.join('').slice(0, 2)}` : kept;
}

/** What a withdrawal pays out right now, at the same rate the app uses. */
export default function ClaimCard() {
  const [amount, setAmount] = createSignal('100');
  const [rate, setRate] = createSignal<number>();

  onSettled(() => {
    let gone = false;
    async function load() {
      try {
        const response = await fetch('/offramp/quote?amount_stablecoin=1');
        const quote = (await response.json()) as { rate?: number };
        if (!gone && response.ok && quote.rate && quote.rate > 0) setRate(quote.rate);
      } catch {
        // Keep the last rate, or the dash.
      }
    }
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    void load();
    const timer = setInterval(onVisible, 60_000);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      gone = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  });

  const payout = () => {
    const now = rate();
    return now ? naira.format((Number(amount()) || 0) * now).split('.') : undefined;
  };

  return (
    <div class="global-hero__transfer-inner">
      <div class="global-hero__calculator hero-calc" data-active-tab="quote">
        <div class="hero-calc__body">
          <div class="hero-calc__send">
            <span class="hero-calc__field-label">You withdraw</span>
            <div class="hero-calc__money-row">
              <div class="hero-calc__currency">
                <img alt="" src="/flags/usdc.png" />
                <span class="hero-calc__code">USDC</span>
              </div>
              <label class="hero-calc__amount">
                <span class="screen-reader-text">Dollars to withdraw</span>
                <input
                  autocomplete="off"
                  inputmode="decimal"
                  type="text"
                  value={amount()}
                  onInput={(event) => {
                    const next = cleanAmount(event.currentTarget.value);
                    event.currentTarget.value = next;
                    setAmount(next);
                  }}
                />
                <span class="hero-calc__amount-display" aria-hidden="true">
                  {dollars.format(Number(amount()) || 0)}
                </span>
              </label>
            </div>
          </div>

          <div class="hero-calc__rate-pill">
            <Icon name="rate" size={32} />
            <span>{rate() ? `1 USDC = ₦${naira.format(rate()!)}` : 'Getting the rate…'}</span>
          </div>

          <div class="hero-calc__receive">
            <span class="hero-calc__field-label">Your bank gets about</span>
            <div class="hero-calc__money-row">
              <div class="hero-calc__currency">
                <img alt="" src="/flags/ngn.png" />
                <span class="hero-calc__code">NGN</span>
              </div>
              <strong class="hero-calc__payout" aria-live="polite">
                {payout()?.[0] ?? '—'}
                <span class="hero-calc__payout-fraction">{payout() ? `.${payout()![1]}` : ''}</span>
              </strong>
            </div>
          </div>

          <div class="hero-calc__actions">
            <a class="global-cta__button" href="/login">
              <span>Open Hie</span>
            </a>
          </div>
        </div>
      </div>

      <div class="hero-currencies">
        <p class="hero-currencies__label">Live rate. You see the exact amount before you approve.</p>
      </div>
    </div>
  );
}
