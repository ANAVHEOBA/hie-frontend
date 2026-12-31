import { Title } from '@solidjs/meta';
import ClaimCard from '../components/ClaimCard/ClaimCard';
import MoneySection from '../components/MoneySection/MoneySection';
import FaqSection from '../components/FaqSection/FaqSection';
import CtaSection from '../components/CtaSection/CtaSection';
import Footer from '../components/Footer/Footer';

export default function Home() {
  // Signed in: straight into the app. Everyone else reads this page. People
  // who used Hie on this device never get here: see SKIP_HOME in Document.
  if (typeof window !== 'undefined') {
    void fetch('/auth/me')
      .then((response) => {
        if (response.ok) window.location.replace(import.meta.env.DEV ? 'http://localhost:3006/' : '/app/');
      })
      .catch(() => {});
  }

  return (
    <main>
      <Title>Hie: a dollar wallet your family can share</Title>
      <section class="hero">
      <div class="hero__photo">
        <picture>
          <img src="/images/hero-photo.webp" alt="" width="1431" height="955" />
        </picture>
      </div>
      <div class="hero__content">
        <div class="hero__copy">
          <h1 class="hero__title">Get paid in dollars, withdraw in naira</h1>
          <div class="hero__badge">
            Let family take from your wallet, up to a limit you set.
          </div>
          <p class="hero__description">
            A dollar wallet for Nigeria on Stellar. No seed phrase to write
            down. Your face or fingerprint approves every payment.
          </p>
        </div>
        <div class="hero__calculator">
          <ClaimCard />
        </div>
      </div>
      </section>
      <MoneySection />
      <FaqSection />
      <CtaSection />
      <Footer />
    </main>
  );
}
