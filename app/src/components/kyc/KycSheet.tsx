import { createEffect, createSignal, Match, Show, Switch } from 'solid-js';
import Sheet from '../Sheet';
import { kyc, kycSheetOpen, postKyc, refreshKyc, setKycSheetOpen } from '../../lib/kyc';
import { me } from '../../lib/me';
import './kyc.css';

// Tier-1 identity verification, sequenced by the server exactly like
// OPay's Kyc1NextTask: this sheet renders whatever /kyc says is next.
//   create_customer -> legal details (creates the Linq customer)
//   submit_nin      -> the 11-digit NIN check
//   null/verified   -> done
// The raw NIN goes straight to the backend -> Linq and is never stored
// or cached anywhere on this device.

export default function KycSheet() {
  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal('');

  createEffect(
    () => kycSheetOpen(),
    (open) => {
      if (open) {
        setMessage('');
        void refreshKyc();
      }
    },
  );

  const close = () => setKycSheetOpen(false);

  const step = () => {
    const state = kyc();
    if (!state) return 'loading';
    if (state.verified) return 'done';
    return state.next_task ?? 'done';
  };

  async function run(path: '/kyc/customer' | '/kyc/verify', body: Record<string, string>) {
    if (busy()) return;
    setBusy(true);
    setMessage('');
    const error = await postKyc(path, body);
    if (error) setMessage(error);
    setBusy(false);
  }

  function submitProfile(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? '').trim();
    void run('/kyc/customer', {
      first_name: field('first_name'),
      last_name: field('last_name'),
      email: field('email'),
      phone: field('phone'),
    });
  }

  function submitNin(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
    event.preventDefault();
    const nin = String(new FormData(event.currentTarget).get('nin') ?? '').trim();
    void run('/kyc/verify', { nin });
  }

  return (
    <Sheet open={kycSheetOpen()} onClose={close}>
      <div class="kyc">
        <Switch>
          <Match when={step() === 'loading'}>
            <p class="kyc__status">Checking your verification status…</p>
          </Match>

          <Match when={step() === 'create_customer'}>
            <header class="kyc__head">
              <span class="kyc__step">Step 1 of 2</span>
              <h2 class="kyc__title">Your legal details</h2>
              <p class="kyc__sub">
                Done once — this unlocks withdrawals to any Nigerian bank.
              </p>
            </header>
            <form class="kyc__form" onSubmit={submitProfile}>
              <input
                class="kyc__input"
                name="first_name"
                placeholder="Legal first name"
                value={me()?.first_name ?? ''}
                autocomplete="given-name"
                required
                disabled={busy()}
              />
              <input
                class="kyc__input"
                name="last_name"
                placeholder="Legal last name"
                autocomplete="family-name"
                required
                disabled={busy()}
              />
              <input
                class="kyc__input"
                name="email"
                type="email"
                placeholder="Email"
                value={me()?.email ?? ''}
                autocomplete="email"
                required
                disabled={busy()}
              />
              <input
                class="kyc__input"
                name="phone"
                type="tel"
                placeholder="Phone number (+234…)"
                autocomplete="tel"
                required
                disabled={busy()}
              />
              <button class="kyc__cta" type="submit" disabled={busy()}>
                {busy() ? 'Saving…' : 'Continue'}
              </button>
            </form>
          </Match>

          <Match when={step() === 'submit_nin'}>
            <header class="kyc__head">
              <span class="kyc__step">Step 2 of 2</span>
              <h2 class="kyc__title">Verify your NIN</h2>
              <p class="kyc__sub">
                The 11-digit number on your NIN slip. We check it with our
                identity partner and never store it.
              </p>
            </header>
            <form class="kyc__form" onSubmit={submitNin}>
              <input
                class="kyc__input kyc__input--nin"
                name="nin"
                inputmode="numeric"
                pattern="[0-9]{11}"
                maxlength="11"
                placeholder="National Identification Number"
                autocomplete="off"
                required
                disabled={busy()}
              />
              <button class="kyc__cta" type="submit" disabled={busy()}>
                {busy() ? 'Verifying…' : 'Verify'}
              </button>
            </form>
          </Match>

          <Match when={step() === 'done'}>
            <div class="kyc__done">
              <span class="kyc__check">✓</span>
              <h2 class="kyc__title">Identity verified</h2>
              <p class="kyc__sub">
                Tier 1 unlocked — you can withdraw to any Nigerian bank.
              </p>
              <button class="kyc__cta" type="button" onClick={close}>
                Done
              </button>
            </div>
          </Match>
        </Switch>

        <Show when={message()}>
          <p class="kyc__error" role="status">{message()}</p>
        </Show>
      </div>
    </Sheet>
  );
}
