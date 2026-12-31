import { createSignal, onCleanup, Show } from 'solid-js';
import { displayName, me, refreshMe, signedIn } from '../../lib/me';
import { kyc, refreshKyc } from '../../lib/kyc';
import Avatar from '../Avatar';
import './HomeHeader.css';
import { withBase } from '../../lib/base';
import { usdcAmount } from '../../lib/balance';
import { newMoney } from '../../lib/activity';
import { balanceHidden } from '../../lib/privacy';

// Action row on the theme header: generated avatar, greeting, qr + bell.
// Revolut's scroll collapse: past the balance the bar turns to glass and
// the greeting swaps for a mini balance, so the number never leaves.

export default function HomeHeader() {
  refreshMe();
  void refreshKyc();

  const [scrolled, setScrolled] = createSignal(false);

  if (typeof window !== 'undefined') {
    const onScroll = () => setScrolled(window.scrollY > 150);
    window.addEventListener('scroll', onScroll, { passive: true });
    onCleanup(() => window.removeEventListener('scroll', onScroll));
  }

  return (
    <header class={['home__action', { 'home__action--scrolled': scrolled() }]}>
      <a class="home__avatar" href={withBase('/me')} aria-label="Profile">
        <Show
          when={signedIn()}
          fallback={<img src={withBase('/logo-mark.svg')} width="32" height="32" alt="" />}
        >
          <Avatar name={displayName()} seed={me()?.user_id} size={32} />
        </Show>
        {/* OPay's tier medal on the avatar — shown once verified. */}
        <Show when={kyc()?.verified}>
          <span class="home__tier" aria-label="KYC tier 1">{kyc()?.tier}</span>
        </Show>
      </a>

      <Show
        when={!scrolled()}
        fallback={<p class="home__hi home__hi--mini">{balanceHidden() ? '****' : usdcAmount().toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</p>}
      >
        <Show
          when={signedIn() !== undefined}
          fallback={<span class="home__hi-skeleton shimmer" />}
        >
          <h1 class="home__hi">Hi{displayName() ? `, ${displayName()}` : ''}</h1>
        </Show>
      </Show>

      <Show when={signedIn() === false}>
        {/* Login lives in hie-frontend — on its own port in dev (localhost
            cookies ignore the port), at the domain root in production. */}
        <a
          class="home__login"
          href={import.meta.env.DEV ? 'http://localhost:3005/login' : '/login'}
          rel="external"
        >
          Log in
        </a>
      </Show>

      <div class="home__icons">
        <a class="home__icon home__icon--qr" href={withBase('/send/tag?scan=1')} aria-label="Scan to pay" />
        <a
          class="home__icon home__icon--bell"
          href={withBase('/activity')}
          aria-label={newMoney() ? `${newMoney()} new payments` : 'Activity'}
        />
        <Show when={signedIn() && newMoney() > 0}>
          <span class="home__bell-dot">{Math.min(newMoney(), 9)}</span>
        </Show>
      </div>
    </header>
  );
}
