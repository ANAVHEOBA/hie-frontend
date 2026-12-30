import { Show } from 'solid-js';
import Avatar from '../Avatar';
import {
  FAMILY_PAGE,
  inNaira,
  leftOf,
  moreWhen,
  nameOf,
  period,
  shareLeft,
  tagOf,
  usd,
  type FamilyLink,
} from '../../lib/family';
import { withBase } from '../../lib/base';
import './family.css';

/** Someone who can take from my wallet, and how much they have left. */
export function GivingRow(props: { link: FamilyLink }) {
  const status = () => {
    const { link } = props;
    if (link.state === 'adding') return 'Being added…';
    if (link.state === 'paused') return 'Paused. Nothing can be taken';
    const left = leftOf(link);
    const limit = `${usd(link.limit_usdc)} ${period(link.period_days).every}`;
    return left === undefined ? `Up to ${limit}` : `${usd(left)} left of ${limit}`;
  };
  return (
    <a class="fam__row" href={withBase(`${FAMILY_PAGE}/${props.link.id}`)}>
      <Avatar name={props.link.name ?? props.link.tag ?? 'H'} seed={props.link.tag ?? ''} size={44} />
      <span class="fam__names">
        <span class="fam__line">
          <span class="fam__name">{nameOf(props.link)}</span>
          <Show when={props.link.new_passkeys && props.link.state === 'active'}>
            <span class="fam__pill">New phone</span>
          </Show>
        </span>
        <span class="fam__sub">{status()}</span>
        <span class={{ fam__bar: true, 'fam__bar--off': props.link.state !== 'active' }}>
          <span style={{ width: `${shareLeft(props.link) * 100}%` }} />
        </span>
      </span>
      <span class="fam__chev">›</span>
    </a>
  );
}

/** A wallet I can take from. The amount is the point, so it is the biggest thing. */
export function ReceivingCard(props: { link: FamilyLink }) {
  const now = () => Number(props.link.available_usdc ?? 0);
  const paused = () => props.link.state === 'paused';
  const note = () => {
    if (paused()) return `${tagOf(props.link)} paused this for now`;
    if (props.link.available_usdc === null) return "Can't check the amount right now";
    const limit = `Up to ${usd(props.link.limit_usdc)} ${period(props.link.period_days).every}`;
    const more = moreWhen(props.link);
    return now() < 0.01 && more ? `More ${more}` : inNaira(now()) || limit;
  };
  return (
    <div class={{ 'fam-take': true, 'fam-take--off': paused() }}>
      <p class="fam-take__from">
        <Avatar name={props.link.tag ?? 'H'} seed={props.link.tag ?? ''} size={24} />
        {tagOf(props.link)} shares with you
      </p>
      <div class="fam-take__main">
        <span class="fam__names">
          <span class="fam-take__amount">
            {props.link.available_usdc === null ? '—' : usd(now())}
            <small>you can take</small>
          </span>
          <span class="fam__sub">{note()}</span>
        </span>
        <Show
          when={!paused() && now() >= 0.01}
          fallback={
            <span class="fam-take__btn fam-take__btn--off">{paused() ? 'Paused' : 'Take'}</span>
          }
        >
          <a class="fam-take__btn" href={withBase(`${FAMILY_PAGE}/take/${props.link.id}`)}>
            Take
          </a>
        </Show>
      </div>
    </div>
  );
}
