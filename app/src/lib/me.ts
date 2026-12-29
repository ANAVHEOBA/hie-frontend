import { createSignal } from 'solid-js';

// Cache-first profile, the way OPay's app does it: render instantly from the
// last /auth/me response, revalidate in the background. The network only
// ever updates the UI, never blocks it.

export type Me = {
  user_id?: string;
  has_passkey?: boolean;
  username?: string | null;
  first_name?: string | null;
  /** Google-verified email — prefills the KYC profile form. */
  email?: string | null;
  /** Stellar contract once the auto-deploy (at account creation) lands. */
  wallet_contract?: string | null;
};

const ME_CACHE_KEY = 'hie-me';

function cachedMe(): Me | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return JSON.parse(localStorage.getItem(ME_CACHE_KEY) ?? 'null') ?? undefined;
  } catch {
    return undefined;
  }
}

const cached = cachedMe();

// undefined = still checking, true/false = known.
export const [signedIn, setSignedIn] = createSignal<boolean | undefined>(
  cached ? true : undefined,
);
export const [me, setMe] = createSignal<Me | undefined>(cached);

/** OPay greets with the first name; we fall back to the username. */
export const displayName = () => me()?.username ?? me()?.first_name ?? '';

let refreshing = false;

export function refreshMe() {
  if (typeof window === 'undefined' || refreshing) return;
  refreshing = true;
  void (async () => {
    try {
      const response = await fetch('/auth/me');
      if (response.ok) {
        const fresh: Me = await response.json();
        localStorage.setItem(ME_CACHE_KEY, JSON.stringify(fresh));
        setMe(fresh);
        setSignedIn(true);
      } else {
        localStorage.removeItem(ME_CACHE_KEY);
        setMe(undefined);
        setSignedIn(false);
      }
    } catch {
      // Network down: keep whatever the cache said rather than flashing a
      // signed-out header.
      setSignedIn(Boolean(me()));
    } finally {
      refreshing = false;
    }
  })();
}
