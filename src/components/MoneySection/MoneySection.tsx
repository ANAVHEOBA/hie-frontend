import './MoneySection.css';

// 1:1 structural replica of XPlace's `global-money` section
// (x.place/nigeria, lines 4771-4992 of the scraped page), with Hie content.

function ProgressBars(props: { active: number }) {
  return (
    <span aria-hidden="true" class="global-money__progress" data-style="bars">
      <i class={props.active >= 1 ? 'active' : ''} />
      <i class={props.active >= 2 ? 'active' : ''} />
      <i class={props.active >= 3 ? 'active' : ''} />
      <i class={props.active >= 4 ? 'active' : ''} />
    </span>
  );
}

function HieBrand() {
  return (
    <span class="global-money__brand global-money__brand--label">
      <span class="global-money__brand-icon">
        <img src="/logo-mark.svg" alt="" width="27" height="27" />
      </span>
      Hie
    </span>
  );
}

const PANEL_STYLE = '--money-background:#eeeeee;--money-crop:50%;--money-mobile-crop:50%';

export default function MoneySection() {
  return (
    <section id="features" class="ctsp-native-block global-money global-money--width-standard global-money--columns-one global-money--cta-dark global-money--cta-normal global-money--cta-center">
      <div class="global-money__intro">
        <h2 class="global-money__title">Send once. Claim anywhere</h2>
        <p class="global-money__description">
          Split a payment between friends, family — even your AI agent. Everyone
          claims their own share on the chain they want, with nothing but a
          passkey.
        </p>
      </div>

      <div class="global-money__features">
        {/* 1 — RECEIVE: photo left, copy right */}
        <div class="global-money__feature" data-mobile-size="normal" data-row-size="normal">
          <div class="global-money__panel global-money__visual" data-placement="media" style={PANEL_STYLE}>
            <picture class="global-money__photo">
              <img src="/images/money-receive.webp" alt="" loading="lazy" />
            </picture>
            <picture class="global-money__phone">
              <img src="/images/money-phone.webp" alt="" loading="lazy" />
            </picture>
            <div class="global-money__amount-row" data-align="bottom" data-has-target="0" data-scale="compact">
              <picture>
                <img
                  class="global-money__flags"
                  src="/images/money-flags.webp"
                  alt=""
                  width="144"
                  height="48"
                />
              </picture>
              <div class="global-money__amount-flow">
                <span class="global-money__amount-pill">
                  <span class="global-money__amount-standard">+ 1,250</span>
                  <span class="global-money__currency">
                    <img src="/images/money-us-flag.svg" alt="" aria-hidden="true" />
                    <b>USD</b>
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div class="global-money__panel global-money__copy" data-placement="text" style={PANEL_STYLE}>
            <span class="global-money__badge"><span>RECEIVE</span></span>
            <ProgressBars active={1} />
            <div class="global-money__copy-bottom">
              <h3>Get paid globally</h3>
              <p>
                Clients and family send dollars from anywhere — it lands straight
                in your Stellar wallet. No bank account needed to receive.
              </p>
            </div>
          </div>
        </div>

        {/* 2 — SPLIT: copy left, photo right */}
        <div class="global-money__feature" data-mobile-size="normal" data-row-size="normal">
          <div class="global-money__panel global-money__copy" data-placement="text" style={PANEL_STYLE}>
            <span class="global-money__badge"><span>SPLIT</span></span>
            <ProgressBars active={2} />
            <div class="global-money__copy-bottom">
              <h3>Split any payment</h3>
              <p>
                One claim link, ten people. Set each share, send the link —
                everyone claims their own cut.
              </p>
            </div>
          </div>

          <div class="global-money__panel global-money__visual" data-placement="media" style={PANEL_STYLE}>
            <picture class="global-money__photo">
              <img src="/images/money-split.webp" alt="" loading="lazy" />
            </picture>
            <div class="global-money__amount-row" data-align="bottom" data-has-target="1" data-scale="large">
              <HieBrand />
              <span class="global-money__bank">10 people</span>
              <div class="global-money__amount-flow">
                <span class="global-money__amount-pill">
                  <span class="global-money__amount-standard">600</span>
                  <span class="global-money__amount-large">600</span>
                  <span class="global-money__currency">
                    <img src="/images/money-us-flag.svg" alt="" aria-hidden="true" />
                    <b>USD</b>
                  </span>
                </span>
                <svg aria-hidden="true" class="global-money__arrow" focusable="false" height="56" viewBox="0 0 56 56" width="56">
                  <use href="#icon-money-send" />
                </svg>
                <span class="global-money__amount-pill">
                  <span class="global-money__amount-standard">10 × 60</span>
                  <span class="global-money__amount-large">10 × 60</span>
                  <span class="global-money__currency">
                    <img src="/images/money-us-flag.svg" alt="" aria-hidden="true" />
                    <b>USD</b>
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3 — CLAIM: photo left, copy right */}
        <div class="global-money__feature" data-mobile-size="normal" data-row-size="normal">
          <div class="global-money__panel global-money__visual" data-placement="media" style={PANEL_STYLE}>
            <picture class="global-money__photo">
              <img src="/images/money-claim.webp" alt="" loading="lazy" />
            </picture>
            <div class="global-money__amount-row" data-align="bottom" data-has-target="1" data-scale="large">
              <HieBrand />
              <span class="global-money__bank">Any chain</span>
              <div class="global-money__amount-flow">
                <span class="global-money__amount-pill">
                  <span class="global-money__amount-standard">150</span>
                  <span class="global-money__amount-large">150</span>
                  <span class="global-money__currency">
                    <img src="/flags/usdc.png" alt="" aria-hidden="true" />
                    <b>USDC</b>
                  </span>
                </span>
                <svg aria-hidden="true" class="global-money__arrow" focusable="false" height="56" viewBox="0 0 56 56" width="56">
                  <use href="#icon-money-send" />
                </svg>
                <span class="global-money__amount-pill">
                  <span class="global-money__amount-standard">150</span>
                  <span class="global-money__amount-large">150</span>
                  <span class="global-money__currency">
                    <img src="/flags/usdc.png" alt="" aria-hidden="true" />
                    <b>USDC</b>
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div class="global-money__panel global-money__copy" data-placement="text" style={PANEL_STYLE}>
            <span class="global-money__badge"><span>CLAIM</span></span>
            <ProgressBars active={3} />
            <div class="global-money__copy-bottom">
              <h3>Claim on any chain</h3>
              <p>
                Recipients pick Stellar, Base or Solana and claim with just a
                passkey. No seed phrase, no app to download.
              </p>
            </div>
          </div>
        </div>

        {/* 4 — AGENT: copy left, photo right */}
        <div class="global-money__feature" data-mobile-size="normal" data-row-size="normal">
          <div class="global-money__panel global-money__copy" data-placement="text" style={PANEL_STYLE}>
            <span class="global-money__badge"><span>AGENT</span></span>
            <ProgressBars active={4} />
            <div class="global-money__copy-bottom">
              <h3>Your AI agent pays its own way</h3>
              <p>
                Add an AI agent as a recipient. It claims its share and spends it
                on the tools it runs on — APIs, compute, subscriptions.
              </p>
            </div>
          </div>

          <div class="global-money__panel global-money__visual" data-placement="media" style={PANEL_STYLE}>
            <picture class="global-money__photo">
              <img src="/images/money-agent.webp" alt="" loading="lazy" />
            </picture>
            <div class="global-money__amount-row" data-align="bottom" data-has-target="0" data-scale="compact">
              <div class="global-money__amount-flow">
                <span class="global-money__amount-pill">
                  <span class="global-money__amount-standard">− 20.00</span>
                  <span class="global-money__currency">
                    <img src="/flags/usdc.png" alt="" aria-hidden="true" />
                    <b>USDC</b>
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <a class="global-money__cta ctsp-cta ctsp-cta--inline-icons ctsp-native-primary-action" href="/">
        <span>Send money</span>
        <svg aria-hidden="true" focusable="false" height="24" viewBox="0 0 24 24" width="24">
          <use href="#icon-apple" />
        </svg>
        <svg aria-hidden="true" focusable="false" height="24" viewBox="0 0 24 24" width="24">
          <use href="#icon-play" />
        </svg>
      </a>
    </section>
  );
}
