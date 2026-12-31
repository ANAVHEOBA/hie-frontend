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
          <h2>Share your wallet, not your keys</h2>
          <p>All you need is your face or fingerprint</p>
        </div>
        <div class="global-cta__actions">
          <a class="global-cta__button ctsp-cta ctsp-native-primary-action" href="/login">
            <span>Open Hie</span>
          </a>
          <a class="global-cta__receive" href="/#features">See what it does</a>
        </div>
      </div>
    </section>
  );
}
