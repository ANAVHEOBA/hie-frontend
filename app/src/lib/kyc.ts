import { createSignal } from 'solid-js';

// Server-driven KYC in the OPay shape: GET /kyc returns the tier and the
// next task to render ("create_customer" -> "submit_nin" -> null). The
// client never decides the order — it renders next_task and posts the
// matching form; the backend's require_tier is the real gate on money
// moves. Cache-first like lib/me.ts: render instantly, revalidate behind.

export type KycStatus = {
  tier: number;
  verified: boolean;
  status: string | null;
  next_task: 'create_customer' | 'submit_nin' | null;
};

const KYC_CACHE_KEY = 'hie-kyc';

function cachedKyc(): KycStatus | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return JSON.parse(localStorage.getItem(KYC_CACHE_KEY) ?? 'null') ?? undefined;
  } catch {
    return undefined;
  }
}

export const [kyc, setKyc] = createSignal<KycStatus | undefined>(cachedKyc());

// One sheet instance lives on home; the nudge and every gated action
// (OPay's before-checker pattern) open it through this signal.
export const [kycSheetOpen, setKycSheetOpen] = createSignal(false);

function remember(status: KycStatus) {
  setKyc(status);
  localStorage.setItem(KYC_CACHE_KEY, JSON.stringify(status));
}

let refreshing = false;

export async function refreshKyc() {
  if (refreshing) return;
  refreshing = true;
  try {
    const response = await fetch('/kyc');
    if (response.ok) remember(await response.json());
  } catch {
    // Offline — keep the cached tier.
  } finally {
    refreshing = false;
  }
}

const FRIENDLY: Record<string, string> = {
  kyc_profile_required: 'Finish your profile first.',
  linq_unavailable: 'Verification is not available right now.',
  linq_provider_unavailable: 'The verification service is busy — try again in a moment.',
  linq_rate_limited: 'Too many attempts — wait a minute and try again.',
  sign_in_required: 'Sign in to verify your identity.',
};

const FIELD_MESSAGES: Record<string, string> = {
  first_name_required: 'Enter your legal first name.',
  last_name_required: 'Enter your legal last name.',
  email_required: 'Enter your email address.',
  phone_required: 'Enter your phone number.',
  nin_must_be_11_digits: 'Your NIN is the 11-digit number on your NIN slip.',
};

/**
 * Posts one KYC step. Returns null on success (kyc() is updated with the
 * fresh server state), else a human message to show. `linq_rejected`
 * relays Linq's own reason (e.g. the NIN didn't match).
 */
export async function postKyc(
  path: '/kyc/customer' | '/kyc/verify',
  body: Record<string, string>,
): Promise<string | null> {
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      remember(await response.json());
      return null;
    }
    const data = (await response.json().catch(() => undefined)) as
      | { error?: string; message?: string }
      | undefined;
    const code = data?.error;
    if (code === 'kyc_invalid_input' && data?.message) {
      return FIELD_MESSAGES[data.message] ?? 'Check your details and try again.';
    }
    if (code === 'linq_rejected' && data?.message) return data.message;
    if (code === 'kyc_profile_required') {
      // The server says we're a step behind its task list — re-sync it.
      void refreshKyc();
    }
    return (code && FRIENDLY[code]) || 'Something went wrong. Try again.';
  } catch {
    return 'Network error. Check your connection and try again.';
  }
}
