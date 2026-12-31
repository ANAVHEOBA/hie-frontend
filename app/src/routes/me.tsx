import { Title } from '@solidjs/meta';
import { Show, createSignal, onSettled } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useNavigate } from '@solidjs/router';
import { displayName, me, refreshMe, signedIn } from '../lib/me';
import { signOutEverywhere } from '../lib/pin';
import { hasLocalPasskey } from '../lib/passkeyDevice';
import { kyc, refreshKyc, setKycSheetOpen } from '../lib/kyc';
import { FAMILY_PAGE, family, refreshFamily } from '../lib/family';
import { shortAddress } from '../lib/transfers';
import { withBase } from '../lib/base';
import { PhIcon, type IconName } from '../components/home/icons';
import Avatar from '../components/Avatar';
import KycSheet from '../components/kyc/KycSheet';
import ScanSheet from '../components/send/ScanSheet';
import ChangePin from '../components/me/ChangePin';
import '../components/activity/tx.css';
import './send/bank.css';
import './send/tag.css';
import './stub.css';
import './me.css';

// Who I am on Hie, how I am protected, and where my wallet lives.

export default function Me() {
  const navigate = useNavigate();
  const [note, setNote] = createSignal('');
  const [codeOpen, setCodeOpen] = createSignal(false);
  const [pinOpen, setPinOpen] = createSignal(false);

  onSettled(() => {
    refreshMe();
    void refreshKyc();
    void refreshFamily();
  });

  const tag = () => me()?.username ?? '';
  const wallet = () => me()?.wallet_contract ?? '';
  const helpers = () => family()?.giving.length ?? 0;

  async function copy(text: string, said: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNote(said);
    } catch {
      setNote("Your browser didn't allow copying.");
    }
    setTimeout(() => setNote(''), 2200);
  }

  async function share() {
    const url = `${window.location.origin}${withBase(`/send/tag?to=${encodeURIComponent(tag())}`)}`;
    if (!navigator.share) return copy(url, 'Your pay link is copied');
    try {
      await navigator.share({ title: `Pay @${tag()} on Hie`, url });
    } catch {
      /* closed the share sheet */
    }
  }

  return (
    <main class="stub me">
      <Title>Me · Hie</Title>
      <Show
        when={signedIn()}
        fallback={
          <div class="stub__empty">
            <span class="stub__icon">
              <PhIcon name="user" size={28} />
            </span>
            <p class="stub__text">Not signed in</p>
          </div>
        }
      >
        <section class="me__top">
          <span class="me__face">
            <Avatar name={displayName()} seed={me()?.user_id} size={96} />
            <Show when={kyc()?.verified}>
              <span class="me__tick" aria-label="Verified">
                ✓
              </span>
            </Show>
          </span>
          <h1 class="me__name">{me()?.first_name || displayName() || 'Your account'}</h1>
          <Show when={tag()} fallback={<p class="me__none">No Hie tag yet</p>}>
            <button class="me__tag" type="button" onClick={() => void copy(tag(), 'Hie tag copied')}>
              @{tag()}
              <PhIcon name="copy" size={15} />
            </button>
          </Show>
        </section>

        <Show when={tag()}>
          <div class="me__quick">
            <button type="button" onClick={() => setCodeOpen(true)}>
              <i><PhIcon name="squares-four" size={22} /></i>
              <span>My code</span>
            </button>
            <button type="button" onClick={() => void share()}>
              <i><PhIcon name="paper-plane-tilt" size={22} /></i>
              <span>Share pay link</span>
            </button>
            <button type="button" onClick={() => setPinOpen(true)}>
              <i><PhIcon name="shield" size={22} /></i>
              <span>Change PIN</span>
            </button>
          </div>
        </Show>

        <h2 class="me__head">Account</h2>
        <div class="me__list">
          <Row
            icon="user"
            title="Identity"
            sub={kyc()?.verified ? 'You can use naira' : 'Needed before you use naira'}
            onClick={kyc()?.verified ? undefined : () => setKycSheetOpen(true)}
          >
            <span class={{ me__pill: true, 'me__pill--ok': Boolean(kyc()?.verified) }}>
              {kyc()?.verified ? 'Verified' : 'Verify'}
            </span>
          </Row>
          <Row
            icon="users-three"
            title="Family"
            sub={
              helpers()
                ? `${helpers()} ${helpers() === 1 ? 'person' : 'people'} can take from you`
                : 'Let family take, up to a limit'
            }
            onClick={() => navigate(withBase(FAMILY_PAGE))}
          />
        </div>

        <h2 class="me__head">Security</h2>
        <div class="me__list">
          <Row
            icon="shield"
            title="Passkey"
            sub={
              hasLocalPasskey()
                ? 'Your face or finger approves payments'
                : 'Unlock with your PIN to set it up here'
            }
          >
            <span class={{ me__pill: true, 'me__pill--ok': hasLocalPasskey() }}>
              {hasLocalPasskey() ? 'On' : 'Not here'}
            </span>
          </Row>
        </div>

        <Show when={wallet()}>
          <h2 class="me__head">Your wallet</h2>
          <div class="me__list">
            <Row
              icon="copy"
              title="Wallet address"
              sub={shortAddress(wallet())}
              onClick={() => void copy(wallet(), 'Wallet address copied')}
            />
            <a
              class="me__row"
              href={`https://stellar.expert/explorer/public/contract/${wallet()}`}
              target="_blank"
              rel="noreferrer"
            >
              <span class="me__ic">
                <PhIcon name="chart-line-up" size={20} />
              </span>
              <span class="me__words">
                <b>See it on Stellar</b>
                <small>Your wallet, on the public record</small>
              </span>
              <span class="me__chev" />
            </a>
          </div>
        </Show>

        <button class="me__signout" type="button" onClick={() => void signOutEverywhere()}>
          Sign Out
        </button>
      </Show>

      <Show when={note()}>
        <p class="me__toast" role="status">
          {note()}
        </p>
      </Show>
      <ChangePin open={pinOpen()} onClose={() => setPinOpen(false)} />
      <ScanSheet
        open={codeOpen()}
        mine
        onClose={() => setCodeOpen(false)}
        onRead={(found) => navigate(withBase(`/send/tag?pay=${encodeURIComponent(found)}`))}
      />
      <KycSheet />
    </main>
  );
}

function Row(props: {
  icon: IconName;
  title: string;
  sub: string;
  onClick?: () => void;
  children?: JSX.Element;
}) {
  return (
    <button
      class="me__row"
      type="button"
      disabled={!props.onClick}
      onClick={() => props.onClick?.()}
    >
      <span class="me__ic">
        <PhIcon name={props.icon} size={20} />
      </span>
      <span class="me__words">
        <b>{props.title}</b>
        <small>{props.sub}</small>
      </span>
      {props.children}
      <Show when={props.onClick}>
        <span class="me__chev" />
      </Show>
    </button>
  );
}
