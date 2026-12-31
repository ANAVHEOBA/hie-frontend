import { createSignal, onCleanup, Show } from 'solid-js';
import { displayName, me, refreshMe, signedIn } from '../../lib/me';
import { kyc, refreshKyc } from '../../lib/kyc';
import Avatar from '../Avatar';
import { PhIcon } from './icons';
import './HomeHeader.css';
import { withBase } from '../../lib/base';
import { usdcAmount } from '../../lib/balance';
import { newMoney } from '../../lib/activity';
import { balanceHidden } from '../../lib/privacy';

// Action row on the theme header: your face, find someone to pay, qr + bell.
// Revolut's scroll collapse: past the balance the bar turns to glass and
// the search swaps for a mini balance, so the number never leaves.

export default function HomeHeader() {
  refreshMe();
  void refreshKyc();

  const [scrolled, setScrolled] = createSignal(false);
  // Glass as soon as anything slides under the bar; the balance joins it later.
  const [glass, setGlass] = createSignal(false);

  if (typeof window !== 'undefined') {
    const onScroll = () => {
      setGlass(window.scrollY > 24);
      setScrolled(window.scrollY > 110);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onCleanup(() => window.removeEventListener('scroll', onScroll));
  }

  return (
    <header class={['home__action', { 'home__action--scrolled': glass() }]}>
      <a class="home__avatar" href={withBase('/me')} aria-label="Profile">
        <Show
          when={signedIn()}
          fallback={<img src={withBase('/logo-mark.svg')} width="32" height="32" alt="" />}
        >
          <Avatar name={displayName()} seed={me()?.user_id} size={44} />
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
        <a class="home__search" href={withBase('/send/tag')}>
          <PhIcon name="search" size={18} />
          Pay anyone
        </a>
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
