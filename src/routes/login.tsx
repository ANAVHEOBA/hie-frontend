import { Title } from '@solidjs/meta';
import { createSignal, Match, Show, Switch } from 'solid-js';
import { Icon } from '../components/ClaimCard/icons';
import {
  createPasskey,
  signInWithDiscoverablePasskey,
  signInWithPasskey,
  WebauthnError,
} from '../lib/webauthn';
import './login.css';

// Page structure extracted from prediction-ui's auth page, restyled to Hie's
// white-and-black system, wired to HieBackend via the Vite dev proxy.
//
// Flow (matches the backend's design):
//   first visit   → Continue with Google (identity) → create passkey (wallet
//                   signer) → claim a username (optional) → done
//   returning     → passkey only; Google stays available behind
//                   "Use a different account"

type Step = 'checking' | 'signed-out' | 'passkey-setup' | 'username' | 'done';

type SignedInUser = {
  user_id: string;
  has_passkey: boolean;
  email?: string | null;
  wallet_contract?: string | null;
};

const EMAIL_KEY = 'hie-email';
const USERNAME_KEY = 'hie-username';

export default function LoginPage() {
  const [step, setStep] = createSignal<Step>('checking');
  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal('');
  // Whether this device itself holds a passkey (set by any platform
  // ceremony). The remembered-account screen leads with what the device
  // can actually do: Face ID here, else Google — never a QR dead-end.
  const deviceHasPasskey = () =>
    typeof window !== 'undefined' && localStorage.getItem('hie-device-passkey') === '1';

  const [rememberedEmail, setRememberedEmail] = createSignal<string | undefined>(
    typeof window === 'undefined'
      ? undefined
      : (localStorage.getItem(EMAIL_KEY) ?? undefined),
  );
  const [showEmailForm, setShowEmailForm] = createSignal(false);
  const [walletAddress, setWalletAddress] = createSignal('');

  function stepAfterSignIn(user: SignedInUser) {
    if (user.wallet_contract) setWalletAddress(user.wallet_contract);
    // Remember the email after ANY sign-in (Google included), so the
    // next visit leads with "Continue with Passkey" instead of Google.
    if (user.email && user.has_passkey) {
      localStorage.setItem(EMAIL_KEY, user.email);
      setRememberedEmail(user.email);
    }
    if (!user.has_passkey) return 'passkey-setup';
    // Passkey exists but no contract yet: the background deploy may still
    // be in flight — watch for it.
    if (!user.wallet_contract) void pollWallet();
    return localStorage.getItem(USERNAME_KEY) ? 'done' : 'username';
  }

  // One-shot session check on the client. (Solid 2.0's createEffect is
  // two-argument; a one-shot side effect is just called directly.)
  if (typeof window !== 'undefined') {
    void (async () => {
      try {
        const response = await fetch('/auth/me');
        if (response.ok) {
          setStep(stepAfterSignIn(await response.json()));
          return;
        }
      } catch {
        // Backend not running — render signed out.
      }
      setStep('signed-out');
    })();
  }

  function signInWithGoogle() {
    if (busy()) return;
    setBusy(true);
    setMessage('');
    window.location.href = '/auth/google/start';
  }

  // Usernameless one-tap (the Ult shape): no email asked — the browser offers
  // the passkey it holds for this domain. Falls back to the email form when
  // the device has no discoverable credential.
  async function discoverableLogin() {
    if (busy()) return;
    setBusy(true);
    setMessage('');
    try {
      await signInWithDiscoverablePasskey();
      const me = await fetch('/auth/me');
      setStep(me.ok ? stepAfterSignIn(await me.json()) : 'signed-out');
    } catch (error) {
      if (error instanceof WebauthnError && error.cancelled) {
        setMessage('Passkey prompt was cancelled. Try again.');
      } else {
        setShowEmailForm(true);
        setMessage('No passkey found on this device — enter your account email to look it up.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function passkeyLogin(email: string) {
    if (busy()) return;
    setBusy(true);
    setMessage('');
    try {
      await signInWithPasskey(email);
      localStorage.setItem(EMAIL_KEY, email);
      setRememberedEmail(email);
      const me = await fetch('/auth/me');
      setStep(me.ok ? stepAfterSignIn(await me.json()) : 'signed-out');
    } catch (error) {
      setMessage(
        error instanceof WebauthnError && error.cancelled
          ? 'Passkey prompt was cancelled. Try again.'
          : 'Couldn’t sign in with that passkey. Check the email or use Google.',
      );
    } finally {
      setBusy(false);
    }
  }

  function submitEmail(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    if (email) void passkeyLogin(email);
  }

  async function setupPasskey() {
    if (busy()) return;
    setBusy(true);
    setMessage('');
    try {
      await createPasskey();
      // The backend starts the sponsored Stellar deploy the moment the
      // passkey registers — watch for the contract in the background.
      void pollWallet();
      setStep('username');
    } catch (error) {
      setMessage(
        error instanceof WebauthnError && error.cancelled
          ? 'Passkey prompt was cancelled. Try again when you’re ready.'
          : 'Passkey setup failed. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function claimUsername(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
    event.preventDefault();
    if (busy()) return;
    const username = String(new FormData(event.currentTarget).get('username') ?? '').trim();
    if (!username) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/auth/username', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username }),
      });
      if (response.ok || response.status === 409) {
        // 409 username_already_set means it's done; username_taken needs a retry.
        const taken =
          response.status === 409 &&
          (await response.json().catch(() => undefined))?.error === 'username_taken';
        if (taken) {
          setMessage(`@${username} is taken — try another.`);
          return;
        }
        localStorage.setItem(USERNAME_KEY, username);
        setStep('done');
        return;
      }
      setMessage(
        response.status === 400
          ? 'Usernames are 3–20 characters: letters, digits, underscore, starting with a letter.'
          : 'Couldn’t claim that username. Try again.',
      );
    } catch {
      setMessage('Couldn’t claim that username. Try again.');
    } finally {
      setBusy(false);
    }
  }

  // Activation happens automatically at account creation — the backend
  // deploys with its own fee payer in the background. This just watches
  // for the contract to land so the done screen can show it.
  let pollingWallet = false;
  async function pollWallet() {
    if (pollingWallet || walletAddress()) return;
    pollingWallet = true;
    try {
      for (let attempt = 0; attempt < 12 && !walletAddress(); attempt++) {
        try {
          const response = await fetch('/wallet/stellar');
          if (!response.ok) return; // no wallet session — nothing to watch
          const status = await response.json();
          const contract = status.wallet?.contract_address;
          if (contract) {
            setWalletAddress(contract);
            return;
          }
        } catch {
          // Transient network error — keep polling.
        }
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    } finally {
      pollingWallet = false;
    }
  }

  async function signOut() {
    if (busy()) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/auth/sign-out', { method: 'POST' });
      if (!response.ok) throw new Error();
      setStep('signed-out');
    } catch {
      setMessage('Couldn’t sign out. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function forgetAccount() {
    localStorage.removeItem(EMAIL_KEY);
    localStorage.removeItem(USERNAME_KEY);
    setRememberedEmail(undefined);
    setShowEmailForm(false);
    setMessage('');
  }

  const PasskeyEmailForm = () => (
    <form class="auth-page__email-form" onSubmit={submitEmail}>
      <input
        class="auth-page__input"
        name="email"
        type="email"
        placeholder="Email you signed up with"
        autocomplete="email webauthn"
        required
        disabled={busy()}
      />
      <button class="auth-page__sign-in-button" type="submit" disabled={busy()}>
        <Icon name="passkey" size={20} />
        {busy() ? 'Waiting for passkey…' : 'Continue with Passkey'}
      </button>
    </form>
  );

  return (
    <main class="auth-page" aria-label="Sign in">
      <Title>Log in · Hie</Title>

      <div class="auth-page__intro">
        <a class="auth-page__mark" href="/" aria-label="Hie — home">
          <img src="/logo-mark.svg" width="72" height="72" alt="" />
        </a>
        <div class="auth-page__brand">
          <span class="auth-page__wordmark">Hie</span>
          <h1 class="auth-page__tagline">
            <Switch fallback="Your passkey is your wallet">
              <Match when={step() === 'passkey-setup'}>Secure your wallet</Match>
              <Match when={step() === 'username'}>Pick your @username</Match>
              <Match when={step() === 'done'}>You’re in</Match>
            </Switch>
          </h1>
        </div>
      </div>

      <div class="auth-page__actions">
        <Switch>
          <Match when={step() === 'checking'}>
            <p class="auth-page__status">Checking your session…</p>
          </Match>

          <Match when={step() === 'signed-out'}>
            <Show
              when={rememberedEmail()}
              fallback={
                <>
                  <Show when={!showEmailForm()}>
                    <button
                      class="auth-page__sign-in-button"
                      type="button"
                      disabled={busy()}
                      onClick={signInWithGoogle}
                    >
                      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                        <path fill="#4285F4" d="M18.333 10.373c0-.561-.05-1.093-.134-1.611H10.18v3.2h4.59a3.95 3.95 0 0 1-1.702 2.54v2.129h2.738c1.604-1.483 2.526-3.669 2.526-6.258" />
                        <path fill="#34A853" d="M10.181 18.695c2.299 0 4.222-.766 5.627-2.064l-2.74-2.129c-.765.51-1.737.823-2.887.823-2.22 0-4.101-1.497-4.775-3.52H2.582v2.193a8.5 8.5 0 0 0 7.599 4.697" />
                        <path fill="#FBBC05" d="M5.406 11.806a5 5 0 0 1-.27-1.625c0-.568.1-1.114.27-1.625V6.364H2.582a8.42 8.42 0 0 0 0 7.634z" />
                        <path fill="#EA4335" d="M10.181 5.037c1.256 0 2.377.433 3.264 1.277l2.426-2.427c-1.468-1.376-3.391-2.22-5.69-2.22a8.5 8.5 0 0 0-7.6 4.697l2.825 2.192c.674-2.022 2.554-3.52 4.775-3.52" />
                      </svg>
                      {busy() ? 'Connecting to Google…' : 'Continue with Google'}
                    </button>
                    <button
                      class="auth-page__sign-in-button auth-page__sign-in-button--outline"
                      type="button"
                      disabled={busy()}
                      onClick={() => void discoverableLogin()}
                    >
                      <Icon name="passkey" size={20} />
                      {busy() ? 'Waiting for passkey…' : 'I already have a passkey'}
                    </button>
                  </Show>
                  <Show when={showEmailForm()}>
                    <PasskeyEmailForm />
                    <button
                      class="auth-page__link-button"
                      type="button"
                      onClick={() => setShowEmailForm(false)}
                    >
                      Back
                    </button>
                  </Show>
                </>
              }
            >
              {(email) => {
                const passkeyButton = (primary: boolean) => (
                  <button
                    class={{
                      'auth-page__sign-in-button': true,
                      'auth-page__sign-in-button--outline': !primary,
                    }}
                    type="button"
                    disabled={busy()}
                    onClick={() => void passkeyLogin(email())}
                  >
                    <Icon name="passkey" size={20} />
                    {busy() ? 'Waiting for passkey…' : 'Continue with Passkey'}
                  </button>
                );
                const googleButton = (primary: boolean) => (
                  <button
                    class={{
                      'auth-page__sign-in-button': true,
                      'auth-page__sign-in-button--outline': !primary,
                    }}
                    type="button"
                    disabled={busy()}
                    onClick={signInWithGoogle}
                  >
                    {busy() ? 'Connecting to Google…' : 'Continue with Google'}
                  </button>
                );
                return (
                  <>
                    <Show
                      when={deviceHasPasskey()}
                      fallback={
                        <>
                          {googleButton(true)}
                          {passkeyButton(false)}
                        </>
                      }
                    >
                      {passkeyButton(true)}
                      {googleButton(false)}
                    </Show>
                    <p class="auth-page__hint">{email()}</p>
                    <button class="auth-page__link-button" type="button" onClick={forgetAccount}>
                      Use a different account
                    </button>
                  </>
                );
              }}
            </Show>
          </Match>

          <Match when={step() === 'passkey-setup'}>
            <p class="auth-page__signed-in">
              Your passkey — Face ID or fingerprint — is the only key that can
              ever move your money. No seed phrase.
            </p>
            <button
              class="auth-page__sign-in-button"
              type="button"
              disabled={busy()}
              onClick={() => void setupPasskey()}
            >
              <Icon name="passkey" size={20} />
              {busy() ? 'Waiting for passkey…' : 'Create my passkey'}
            </button>
            <button
              class="auth-page__link-button"
              type="button"
              disabled={busy()}
              onClick={() => void signOut()}
            >
              Sign out
            </button>
          </Match>

          <Match when={step() === 'username'}>
            <p class="auth-page__signed-in">
              Friends can send you money with just your @username. You can also
              set it later.
            </p>
            <form class="auth-page__email-form" onSubmit={claimUsername}>
              <input
                class="auth-page__input"
                name="username"
                type="text"
                placeholder="@username"
                autocomplete="off"
                minLength={3}
                maxLength={20}
                required
                disabled={busy()}
              />
              <button class="auth-page__sign-in-button" type="submit" disabled={busy()}>
                {busy() ? 'Claiming…' : 'Claim username'}
              </button>
            </form>
            <button
              class="auth-page__link-button"
              type="button"
              disabled={busy()}
              onClick={() => setStep('done')}
            >
              Skip for now
            </button>
          </Match>

          <Match when={step() === 'done'}>
            <p class="auth-page__signed-in">You’re signed in and your wallet is ready.</p>
            <Show
              when={walletAddress()}
              fallback={
                <p class="auth-page__hint">
                  Your wallet is going live on Stellar in the background — Hie
                  covers the fee.
                </p>
              }
            >
              <p class="auth-page__hint">
                Wallet {walletAddress().slice(0, 6)}…{walletAddress().slice(-6)} · live on Stellar
              </p>
            </Show>
            {/* The app (hie-ui) sits on its own port in dev (the session
                carries over: localhost cookies ignore the port) and under
                /app/ on this domain in production. */}
            {/* rel="external": the app is a separate SPA under /app/, so the
                landing router must NOT intercept this click — a real page
                load lets the Vercel rewrite serve the app's own bundle. */}
            <a
              class="auth-page__sign-in-button"
              href={import.meta.env.DEV ? 'http://localhost:3006/' : '/app/'}
              rel="external"
            >
              Continue to Hie
            </a>
            <button
              class="auth-page__sign-in-button auth-page__sign-in-button--outline"
              type="button"
              disabled={busy()}
              onClick={() => void signOut()}
            >
              {busy() ? 'Signing out…' : 'Sign out'}
            </button>
          </Match>
        </Switch>

        <Show when={message()}>
          <p class="auth-page__status" role="status">{message()}</p>
        </Show>

        <Show when={step() === 'signed-out'}>
          <p class="auth-page__agreement">
            By continuing, you agree to our <strong>Terms of Service</strong> and{' '}
            <strong>Privacy Policy</strong>
          </p>
        </Show>
      </div>
    </main>
  );
}
