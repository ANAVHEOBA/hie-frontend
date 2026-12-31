import { createSignal } from 'solid-js';
import { labelPasskeys } from './passkeyDevice';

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

// Whose money and history the caches below belong to.
const OWNER_KEY = 'hie-account';
export const ACCOUNT_CACHES = ['hie-balance', 'hie-activity', 'hie-activity-seen', 'hie-kyc', 'hie-family', 'hie-earn'];

/**
 * Drops what was saved for another account on this device. Returns true when
 * something was, because the page may already be showing it.
 */
function switchAccount(userId: string): boolean {
  try {
    if (localStorage.getItem(OWNER_KEY) === userId) return false;
    const stale = ACCOUNT_CACHES.some((key) => localStorage.getItem(key) !== null);
    for (const key of ACCOUNT_CACHES) localStorage.removeItem(key);
    localStorage.setItem(OWNER_KEY, userId);
    return stale;
  } catch {
    return false; // private browsing: nothing was saved
  }
}

let refreshing = false;

/**
 * Unlocking swaps the session cookie, so a request already in flight can
 * come back 401 for a session that is fine. Only a second 401 is final.
 */
async function fetchMe(): Promise<Response> {
  const first = await fetch('/auth/me');
  if (first.status !== 401) return first;
  await new Promise((resolve) => setTimeout(resolve, 800));
  return fetch('/auth/me');
}

export function refreshMe() {
  if (typeof window === 'undefined' || refreshing) return;
  refreshing = true;
  void (async () => {
    try {
      const response = await fetchMe();
      if (response.ok) {
        const fresh: Me = await response.json();
        localStorage.setItem(ME_CACHE_KEY, JSON.stringify(fresh));
        if (fresh.user_id && switchAccount(fresh.user_id)) {
          window.location.reload();
          return;
        }
        setMe(fresh);
        setSignedIn(true);
        labelPasskeys(fresh);
      } else if (response.status !== 401) {
        throw new Error('Server unavailable');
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
