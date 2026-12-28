import './CtaSection.css';

// 1:1 structural replica of XPlace's closing `global-cta` section, with Hie content.

export default function CtaSection() {
  return (
    <section class="ctsp-native-block global-cta">
      <picture class="global-cta__photo">
        <img src="/images/cta-photo.webp" alt="" loading="lazy" />
      </picture>

      <div class="global-cta__content">
        <div class="global-cta__heading">
          <h2>Split, send &amp; claim with Hie</h2>
          <p>One link is all it takes</p>
        </div>
        <div class="global-cta__actions">
          <a class="global-cta__button ctsp-cta ctsp-native-primary-action" href="/">
            <span>Send money</span>
            <span class="global-cta__stores">
              <span class="global-cta__store">
                <svg aria-hidden="true" focusable="false" height="24" viewBox="0 0 24 24" width="24">
                  <use href="#icon-apple" />
                </svg>
              </span>
              <span class="global-cta__store">
                <svg aria-hidden="true" focusable="false" height="24" viewBox="0 0 24 24" width="24">
                  <use href="#icon-play" />
                </svg>
              </span>
            </span>
          </a>
          <a class="global-cta__receive" href="#receive">See ways to claim</a>
        </div>
      </div>
    </section>
  );
}
