import './Footer.css';

// 1:1 structural replica of XPlace's `global-footer`, with Hie content.

const SOCIALS = [
  { label: 'Discord', icon: 'ctsp-icon-discord' },
  { label: 'X', icon: 'ctsp-icon-x' },
  { label: 'Telegram', icon: 'ctsp-icon-telegram' },
  { label: 'Instagram', icon: 'ctsp-icon-instagram' },
  { label: 'YouTube', icon: 'ctsp-icon-youtube' },
  { label: 'LinkedIn', icon: 'ctsp-icon-linkedin' },
];

export default function Footer() {
  return (
    <footer class="global-footer global-footer--has-menu">
      <div class="global-footer__inner">
        <div class="global-footer__top">
          <div class="global-footer__column">
            <h2>Product</h2>
            <ul class="global-footer__menu">
              <li><a href="/#features">Passkey wallet</a></li>
              <li><a href="/#features">Claim links</a></li>
              <li><a href="/#features">Splits</a></li>
              <li><a href="/#features">AI agents</a></li>
              <li><a href="/#features">Live map</a></li>
            </ul>
          </div>

          <div class="global-footer__column">
            <h2>Company</h2>
            <ul class="global-footer__menu">
              <li><a href="/">Blog</a></li>
            </ul>
          </div>

          <div class="global-footer__column">
            <h2>Chains</h2>
            <ul class="global-footer__menu">
              <li><a href="/">Stellar</a></li>
              <li><a href="/">Base</a></li>
              <li><a href="/">Solana</a></li>
            </ul>
          </div>

          <div class="global-footer__column">
            <h2>Support</h2>
            <ul class="global-footer__menu">
              <li><a href="/#faq">Help</a></li>
              <li><a href="/#faq">FAQ</a></li>
            </ul>
          </div>

          <div class="global-footer__column global-footer__social-column">
            <h2>Follow us</h2>
            <ul class="global-footer__socials">
              {SOCIALS.map((s) => (
                <li>
                  <a aria-label={s.label} href="/">
                    <svg aria-hidden="true" focusable="false" height="24" viewBox="0 0 24 24" width="24">
                      <use href={`#${s.icon}`} />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div class="global-footer__middle">
          <a aria-label="Home" class="global-footer__logo" href="/">
            <img src="/logo-mark.svg" alt="Hie" width="44" height="44" />
            <span class="global-footer__logo-word">Hie</span>
          </a>
          <div class="global-footer__legal">
            <ul class="global-footer__legal-column">
              <li><a href="/">Terms of Service</a></li>
              <li><a href="/">Privacy Policy</a></li>
              <li><a href="/">Prohibitions</a></li>
            </ul>
            <ul class="global-footer__legal-column">
              <li><a href="/">Wallet Terms</a></li>
              <li><a href="/">Cookie Policy</a></li>
              <li><a href="/">Claim Terms</a></li>
            </ul>
            <ul class="global-footer__legal-column">
              <li><a href="/">Agent Wallet Terms</a></li>
              <li><a href="/">E-Sign &amp; Electronic Communications Notice</a></li>
            </ul>
          </div>
          <div class="global-footer__stores">
            <a aria-label="App Store" href="/">
              <svg aria-hidden="true" focusable="false" height="24" viewBox="0 0 24 24" width="24">
                <use href="#icon-apple" />
              </svg>
            </a>
            <a aria-label="Google Play" href="/">
              <svg aria-hidden="true" focusable="false" height="24" viewBox="0 0 24 24" width="24">
                <use href="#icon-play" />
              </svg>
            </a>
          </div>
        </div>

        <p class="global-footer__disclaimer">
          © 2026 Hie. Hie is a technology demo built on Stellar; it is not a
          bank, licensed lender or investment firm, and it does not take custody
          of client assets. Third-party names are property of their respective
          owners.
        </p>
      </div>
    </footer>
  );
}
