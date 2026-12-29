import { Title } from '@solidjs/meta';
import ClaimCard from '../components/ClaimCard/ClaimCard';
import MoneySection from '../components/MoneySection/MoneySection';
import FaqSection from '../components/FaqSection/FaqSection';
import CtaSection from '../components/CtaSection/CtaSection';
import Footer from '../components/Footer/Footer';

export default function Home() {
  // Opening Hie behaves like opening OPay or Spenda: a live session goes
  // straight into the app (the lock screen takes it from there), anyone
  // else lands on sign-in. The marketing page never stands in the way.
  if (typeof window !== 'undefined') {
    void (async () => {
      let signedOut = false;
      let reached = false;
      try {
        const response = await fetch('/auth/me');
        reached = response.ok;
        signedOut = response.status === 401;
      } catch {
        // Unreachable: the device's cached profile decides below.
      }
      const known = localStorage.getItem('hie-me') !== null;
      const app = import.meta.env.DEV ? 'http://localhost:3006/' : '/app/';
      window.location.replace(!signedOut && (reached || known) ? app : '/login');
    })();
  }

  return (
    <main>
      <Title>Hie</Title>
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
            Withdraw to any Nigerian bank with no fixed fee.
          </div>
          <p class="hero__description">
            Get paid from anywhere in the world, straight to your Stellar
            wallet. No seed phrase, no waiting — just your passkey.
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
