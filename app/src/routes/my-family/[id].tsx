import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { useNavigate, useParams } from '@solidjs/router';
import Avatar from '../../components/Avatar';
import Sheet from '../../components/Sheet';
import ApproveSheet, { type Approval } from '../../components/family/ApproveSheet';
import LimitPicker from '../../components/family/LimitPicker';
import { PhIcon } from '../../components/home/icons';
import {
  FAMILY_PAGE,
  family,
  leftOf,
  loadRate,
  moreWhen,
  nameOf,
  period,
  prepareChange,
  renameMember,
  shareLeft,
  tagOf,
  usd,
  watchFamily,
  type FamilyLink,
} from '../../lib/family';
import { me } from '../../lib/me';
import { withBase } from '../../lib/base';
import { listTransfers, type TagTransfer } from '../../lib/transfers';
import '../send/bank.css';
import '../../components/family/family.css';

// One person who can take from my wallet: what is left, what they took, and
// the controls. Pause sits in the open, because it is for a bad moment.

const RING = 2 * Math.PI * 88;

export default function FamilyMember() {
  const params = useParams();
  const navigate = useNavigate();
  const [approval, setApproval] = createSignal<Approval | undefined>(undefined);
  const [removing, setRemoving] = createSignal(false);
  const [limitOpen, setLimitOpen] = createSignal(false);
  const [limit, setLimit] = createSignal('');
  const [nameOpen, setNameOpen] = createSignal(false);
  const [name, setName] = createSignal('');
  const [nameNote, setNameNote] = createSignal('');
  const [taken, setTaken] = createSignal<TagTransfer[]>([]);

  onSettled(() => {
    loadRate();
    return watchFamily();
  });

  const link = () => family()?.giving.find((item) => item.id === params.id);

  // Their takes, again whenever the amount left moves.
  createEffect(
    () => ({ tag: link()?.tag, spent: link()?.spent_usdc }),
    ({ tag }) => {
      if (!tag) return;
      listTransfers().then(
        (all) =>
          setTaken(
            all.filter(
              (item) => item.family && item.direction === 'sent' && item.tag === tag && item.state !== 'unsent',
            ),
          ),
        () => {},
      );
    },
  );

  const limitWords = (to: FamilyLink) => `${usd(to.limit_usdc)} ${period(to.period_days).every}`;

  function pause(to: FamilyLink) {
    const who = nameOf(to);
    setApproval(
      to.state === 'paused'
        ? {
            title: `Let ${who} take money again?`,
            text: `${who} can take up to ${limitWords(to)} again. What they already took still counts.`,
            button: 'Turn on',
            prepare: () => prepareChange(to.id, 'resume'),
            doing: 'Turning it on',
            done: { title: 'Back on', text: `${who} can take money again.` },
          }
        : {
            title: `Pause ${who}?`,
            text: `${who} can't take anything until you turn it back on.`,
            button: 'Pause',
            prepare: () => prepareChange(to.id, 'pause'),
            doing: 'Pausing',
            done: { title: 'Paused', text: `${who} can't take anything from your wallet now.` },
          },
    );
  }

  function changeLimit(to: FamilyLink) {
    const who = nameOf(to);
    const amount = limit();
    const words = `${usd(amount)} ${period(to.period_days).every}`;
    setLimitOpen(false);
    setApproval({
      title: 'Change the limit?',
      text: `${who} can take up to ${words}. What they already took still counts.`,
      rows: [
        { label: 'Now', value: limitWords(to) },
        { label: 'New limit', value: words },
      ],
      button: 'Change',
      prepare: () => prepareChange(to.id, 'limit', amount),
      doing: 'Changing the limit',
      done: { title: 'Limit changed', text: `${who} can take up to ${words}.` },
    });
  }

  function allowPhone(to: FamilyLink) {
    const who = nameOf(to);
    setApproval({
      title: `Allow ${who}'s new phone?`,
      text: `Ask ${who} first, to be sure it is theirs. Their old phone keeps working, and both share one limit.`,
      button: 'Allow',
      prepare: () => prepareChange(to.id, 'passkeys'),
      doing: 'Allowing the new phone',
      done: { title: 'New phone allowed', text: `${who} can take money with it now.` },
    });
  }

  function remove(to: FamilyLink) {
    const who = nameOf(to);
    setRemoving(true);
    setApproval({
      title: `Remove ${who}?`,
      text: `${who} won't be able to take money from your wallet. What they already took stays with them.`,
      button: 'Remove',
      danger: true,
      prepare: () => prepareChange(to.id, 'remove'),
      doing: `Removing ${who}`,
      done: { title: 'Removed', text: `${who} can no longer take from your wallet.` },
    });
  }

  function closeApproval(done: boolean) {
    const leave = done && removing();
    setApproval(undefined);
    setRemoving(false);
    if (leave) navigate(withBase(FAMILY_PAGE), { replace: true });
  }

  async function saveName(to: FamilyLink) {
    setNameNote('');
    try {
      await renameMember(to.id, name());
      setNameOpen(false);
    } catch (error) {
      setNameNote(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    }
  }

  return (
    <main class="ob fam">
      <Title>Family · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <a class="ob__back" href={withBase(FAMILY_PAGE)} aria-label="Back">
            ‹
          </a>
          <h1 class="ob__bar-title">{link() ? nameOf(link()!) : 'Family'}</h1>
        </header>

        <Show
          when={link()}
          fallback={
            <p class="fam__foot">{family() ? 'This person can’t take from your wallet.' : 'Loading…'}</p>
          }
        >
          {(to) => (
            <>
              <section class="fam__ring-card">
                <div class={{ fam__ring: true, 'fam__ring--off': to().state !== 'active' }}>
                  <svg viewBox="0 0 200 200" aria-hidden="true">
                    <circle cx="100" cy="100" r="88" />
                    <circle
                      class="fam__ring-on"
                      cx="100"
                      cy="100"
                      r="88"
                      stroke-dasharray={`${RING * shareLeft(to())} ${RING}`}
                    />
                  </svg>
                  <div class="fam__ring-in">
                    <Avatar name={to().name ?? to().tag ?? 'H'} seed={to().tag ?? ''} size={40} />
                    <span class="fam__ring-amount">
                      {to().state === 'paused'
                        ? 'Paused'
                        : to().state === 'adding'
                          ? 'Adding…'
                          : leftOf(to()) === undefined
                            ? '—'
                            : usd(leftOf(to())!)}
                    </span>
                    <span class="fam__sub">
                      {to().state === 'active' ? `left of ${limitWords(to())}` : limitWords(to())}
                    </span>
                  </div>
                </div>
                <button
                  class="fam__rename"
                  type="button"
                  onClick={() => {
                    setName(to().name ?? '');
                    setNameNote('');
                    setNameOpen(true);
                  }}
                >
                  {tagOf(to())}
                  <PhIcon name="pencil-simple" size={14} />
                </button>
                <p class="fam__sub">
                  {usd(to().spent_usdc ?? 0)} taken in {period(to().period_days).last}
                  {moreWhen(to()) ? ` · more ${moreWhen(to())}` : ''}
                </p>
              </section>

              <Show when={to().new_passkeys && to().state === 'active'}>
                <button class="fam__notice" type="button" onClick={() => allowPhone(to())}>
                  <span class="fam__names">
                    <span class="fam__name">{nameOf(to())} has a new phone</span>
                    <span class="fam__sub">It can't take money until you allow it.</span>
                  </span>
                  <span class="fam__pill">Allow</span>
                </button>
              </Show>

              <div class="fam__controls">
                <button
                  type="button"
                  disabled={to().state !== 'active'}
                  onClick={() => {
                    setLimit(String(Number(to().limit_usdc)));
                    setLimitOpen(true);
                  }}
                >
                  <PhIcon name="chart-line-up" size={22} />
                  Change limit
                </button>
                <button type="button" disabled={to().state === 'adding'} onClick={() => pause(to())}>
                  <PhIcon name="pause-circle" size={22} />
                  {to().state === 'paused' ? 'Turn on' : 'Pause'}
                </button>
              </div>

              <h2 class="fam__caption">What they took</h2>
              <div class="fam__list">
                <For
                  each={taken()}
                  fallback={<p class="fam__none">Nothing yet. It will show here when they do.</p>}
                >
                  {(item) => (
                    <a class="fam__took" href={withBase(`/receipt/t-${item.id}`)}>
                      <span class="fam__names">
                        <span class="fam__name">{item.note || 'Taken'}</span>
                        <span class="fam__sub">
                          {new Date(item.created_at_unix * 1000).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </span>
                      <span class="fam__name">-{usd(item.amount_usdc)}</span>
                    </a>
                  )}
                </For>
              </div>

              <button class="fam__remove" type="button" onClick={() => remove(to())}>
                Remove {nameOf(to())}
              </button>
              <Show when={me()?.wallet_contract}>
                {(wallet) => (
                  <p class="fam__foot">
                    Your wallet keeps this limit on Stellar. Even Hie can't go past it.{' '}
                    <a
                      href={`https://stellar.expert/explorer/public/contract/${wallet()}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      See your wallet
                    </a>
                  </p>
                )}
              </Show>

              <Sheet open={limitOpen()} onClose={() => setLimitOpen(false)}>
                <div class="fam__approve">
                  <p class="ob__review-title">New limit</p>
                  <LimitPicker amount={limit()} onAmount={setLimit} />
                  <button
                    class="ob__confirm ob__confirm--sheet"
                    type="button"
                    disabled={Number(limit()) < 1 || Number(limit()) === Number(to().limit_usdc)}
                    onClick={() => changeLimit(to())}
                  >
                    Continue
                  </button>
                </div>
              </Sheet>

              <Sheet open={nameOpen()} onClose={() => setNameOpen(false)}>
                <div class="fam__approve">
                  <p class="ob__review-title">What do you call them?</p>
                  <input
                    class="tg__input"
                    aria-label="Name"
                    placeholder="Mum, Dad, Tunde…"
                    maxlength="20"
                    value={name()}
                    onInput={(event) => setName(event.currentTarget.value)}
                  />
                  <p class="ob__cat-hint">Only you see this</p>
                  <Show when={nameNote()}>
                    <p class="ob__error" role="alert">
                      {nameNote()}
                    </p>
                  </Show>
                  <button
                    class="ob__confirm ob__confirm--sheet"
                    type="button"
                    onClick={() => void saveName(to())}
                  >
                    Save
                  </button>
                </div>
              </Sheet>
            </>
          )}
        </Show>
      </div>
      <ApproveSheet
        approval={approval()}
        onClose={() => closeApproval(false)}
        onDone={() => closeApproval(true)}
      />
    </main>
  );
}
