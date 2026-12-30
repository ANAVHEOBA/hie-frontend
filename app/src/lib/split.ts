// Split links: put an amount aside for a number of people, share one link, and
// everyone who joins gets the same share. The money stays in the owner's wallet
// until then.

import type { Ready } from './family';
import { withBase } from './base';
import { TransferApiError, parse, post, type PreparedTransfer } from './transfers';
import { signChallenge } from './webauthn';

export type SplitLink = {
  id: string;
  code: string;
  state:
    | 'created'
    | 'activating'
    | 'active'
    | 'processing'
    | 'processed'
    | 'expired'
    | 'cancelled';
  total_usdc: string;
  share_usdc: string;
  people: number;
  joined: number;
  paid: number;
  paid_usdc: string;
  reference: string | null;
  created_at_unix: number;
  expires_at_unix: number;
};

export type SplitDetails = SplitLink & {
  joiners: { tag: string | null; paid: boolean; joined_at_unix: number }[];
};

/** A link as someone who was sent it sees it. */
export type SharedSplit = {
  owner_tag: string | null;
  state: 'open' | 'full' | 'expired' | 'cancelled';
  share_usdc: string;
  people: number;
  joined: number;
  reference: string | null;
  expires_at_unix: number;
  mine: boolean;
  my_share: 'sending' | 'sent' | null;
  transfer_id: string | null;
};

export const SPLIT_PAGE = '/split';
export const JOIN_PAGE = '/join';
export const MAX_PEOPLE = 50;
export const MIN_SHARE = 0.1;

/** What each person gets, in whole cents, as the server works it out. */
export const shareOf = (total: string, people: number) =>
  Math.floor((Number(total) * 100) / people + 1e-6) / 100;

export const splitUrl = (link: SplitLink) =>
  `${window.location.origin}${withBase(`${JOIN_PAGE}/${link.code}`)}`;

export const STATE_WORDS: Record<SplitLink['state'], string> = {
  created: 'Not finished',
  activating: 'Getting ready',
  active: 'Open',
  processing: 'Paying',
  processed: 'Everyone paid',
  expired: 'Ended',
  cancelled: 'Stopped',
};

export async function listSplits(): Promise<SplitLink[]> {
  const links = await parse<SplitLink[]>(await fetch('/split-links'));
  return Array.isArray(links) ? links : [];
}

export const getSplit = async (id: string): Promise<SplitDetails> =>
  parse(await fetch(`/split-links/${id}`));

/** Gets a link ready to approve. Moves no money. */
export async function prepareSplit(
  input: { amountUsdc: string; people: number; reference: string; days: number },
  onMade: (link: SplitLink) => void,
): Promise<Ready> {
  const { link, publicKey } = await parse<{
    link: SplitLink;
    publicKey: PreparedTransfer['publicKey'];
  }>(
    await post('/split-links', {
      request_id: crypto.randomUUID(),
      amount_usdc: input.amountUsdc,
      people: input.people,
      reference: input.reference,
      expiry_period: `P${input.days}D`,
    }),
  );
  return {
    approve: async (onApproved) => {
      const credential = await signChallenge(publicKey);
      onApproved();
      onMade(link);
      let seen: SplitLink | undefined;
      try {
        // `keepalive`: closing the page right after approving must not stop it.
        seen = await parse<SplitLink>(
          await post(`/split-links/${link.id}/approve`, { credential }, { keepalive: true }),
        );
      } catch (error) {
        // `registration_failed` is the server's own storage error: not a "no".
        if (error instanceof TransferApiError && error.code !== 'registration_failed') throw error;
      }
      let started = seen?.state === 'activating';
      const waiting = () => !seen || seen.state === 'activating' || seen.state === 'created';
      for (let tries = 0; waiting() && tries < 60; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        seen = await getSplit(link.id).catch(() => undefined);
        if (seen?.state === 'activating') started = true;
        if (seen?.state === 'created' && started) {
          throw new Error('The network did not take this. Try again.');
        }
      }
      return !waiting();
    },
  };
}

export async function stopSplit(id: string): Promise<void> {
  const response = await post(`/split-links/${id}/cancel`, {});
  if (!response.ok) await parse(response);
}

/** Opens the phone's share sheet, or copies the link. True when it was copied. */
export async function shareSplit(link: SplitLink, share: string): Promise<boolean> {
  const url = splitUrl(link);
  const text = `${link.reference ? `${link.reference}: ` : ''}${share} each for the first ${link.people} people to join.`;
  try {
    if (navigator.share) {
      await navigator.share({ text, url });
      return false;
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return true;
  } catch {
    return false; // they closed the share sheet
  }
}

/* ---- joining ---- */

export const lookAtSplit = async (code: string): Promise<SharedSplit> =>
  parse(await fetch(`/split-links/join/${encodeURIComponent(code)}`));

export const joinSplit = async (code: string): Promise<SharedSplit> =>
  parse(await post(`/split-links/join/${encodeURIComponent(code)}`, {}));

// Someone new has to sign up first, which leaves this page. This is how they
// get back to the link afterwards.
const WAITING_KEY = 'hie-join';
const WAITING_FOR_MS = 24 * 60 * 60_000;

export function rememberJoin(code: string) {
  try {
    localStorage.setItem(WAITING_KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    // Private browsing: they can open the link again.
  }
}

/** The link to go back to, once. */
export function takeJoin(): string | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(WAITING_KEY) ?? 'null') as {
      code?: unknown;
      at?: unknown;
    } | null;
    localStorage.removeItem(WAITING_KEY);
    return typeof saved?.code === 'string' && Date.now() - Number(saved.at) < WAITING_FOR_MS
      ? saved.code
      : undefined;
  } catch {
    return undefined;
  }
}

/** People who were sent a link see it before they sign in. */
export const onJoinPage = () =>
  typeof window !== 'undefined' && window.location.pathname.startsWith(withBase(`${JOIN_PAGE}/`));
