import { createSignal, Match, onCleanup, Switch } from 'solid-js';
import { me, refreshMe, signedIn } from '../../lib/me';
import './SetupNudge.css';

// Activation nudge — Revolut's home drives the next step instead of
// just displaying. The wallet auto-deploys at account creation; this
// makes that visible: a quiet "setting up" row that flips to a one-time
// "wallet live" confirmation when the contract lands.

const CELEBRATED_KEY = 'hie-wallet-celebrated';

export default function SetupNudge() {
  const [celebrated, setCelebrated] = createSignal(
    typeof window !== 'undefined' && localStorage.getItem(CELEBRATED_KEY) === '1',
  );

  const deploying = () =>
    signedIn() === true && me()?.has_passkey === true && !me()?.wallet_contract;
  const justLive = () =>
    signedIn() === true && !!me()?.wallet_contract && !celebrated();

  // While the deploy is in flight, watch for the contract.
  if (typeof window !== 'undefined') {
    const id = setInterval(() => {
      if (deploying()) void refreshMe();
    }, 5000);
    onCleanup(() => clearInterval(id));
  }

  function dismiss() {
    setCelebrated(true);
    localStorage.setItem(CELEBRATED_KEY, '1');
  }

  const contract = () => {
    const address = me()?.wallet_contract ?? '';
    return address ? `${address.slice(0, 4)}…${address.slice(-4)}` : '';
  };

  return (
    <Switch>
      <Match when={deploying()}>
        <section class="nudge" aria-label="Wallet setup">
          <span class="nudge__pulse" />
          <span class="nudge__text">
            Setting up your wallet on Stellar — free, about 15 seconds
          </span>
          <span class="nudge__bar shimmer" />
        </section>
      </Match>
      <Match when={justLive()}>
        <section class="nudge nudge--live" aria-label="Wallet ready">
          <span class="nudge__check">✓</span>
          <span class="nudge__text">
            Wallet live on Stellar · {contract()}
          </span>
          <button class="nudge__dismiss" type="button" onClick={dismiss} aria-label="Dismiss">
            ✕
          </button>
        </section>
      </Match>
    </Switch>
  );
}
