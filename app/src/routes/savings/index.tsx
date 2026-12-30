import { For, Match, Show, Switch, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { PhIcon, type IconName } from '../../components/home/icons';
import { TxRow } from '../../components/activity/TxRow';
import LimitPicker from '../../components/family/LimitPicker';
import { activity, refreshActivity } from '../../lib/activity';
import {
  EARN_PAGE,
  earn,
  earnProblem,
  earnedNow,
  gain,
  hasSavings,
  percent,
  rateNow,
  savedNow,
  watchEarn,
} from '../../lib/earn';
import { loadRate, usd } from '../../lib/family';
import { withBase } from '../../lib/base';
import '../send/bank.css';
import '../../components/family/family.css';
import '../../components/earn/earn.css';

// OPay's savings page: one big balance, what it has made, then the moves.
// Before there is a balance, a calculator takes its place.

const FACTS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'users-three',
    title: 'Where the money goes',
    text: 'It is lent to borrowers through Blend, on Stellar. It moves only with your passkey, so Hie can never take it.',
  },
  {
    icon: 'chart-line-up',
    title: 'The rate moves',
    text: 'It goes up when more people borrow, and down when fewer do. It is not a promise.',
  },
  {
    icon: 'hand-coins',
    title: 'Take it out anytime',
    text: 'It usually takes seconds. If most of the money is lent out, you may have to wait.',
  },
  {
    icon: 'bank',
    title: 'This is not a bank deposit',
    text: 'It is not insured. If Blend has a problem, or borrowers fail to pay, you could lose money.',
  },
];

export default function Savings() {
  const [amount, setAmount] = createSignal('100');

  onSettled(() => {
    loadRate();
    void refreshActivity();
    return watchEarn();
  });

  const moves = () => (activity() ?? []).filter((tx) => tx.kind === 'earn').slice(0, 10);
  const open = () => earn()?.state !== 'paused';
  const whole = () => usd(savedNow());
  /** The digits after the cents, which are the ones you can see moving. */
  const rest = () => savedNow().toFixed(7).slice(-5);
  const dollars = () => {
    const text = whole();
    return text.includes('.') ? text : `${text}.00`;
  };

  return (
    <main class="ob fam">
      <Title>Earn · Hie</Title>
      <div class="ob__inner">
        <h1 class="earn__title">Earn</h1>

        <Switch>
          <Match when={hasSavings()}>
            <section class="earn__card" aria-label="Your savings">
              <p class="earn__label">
                Your savings
                <span class="earn__rate">about {percent()} a year</span>
              </p>
              <p class="earn__balance">
                {dollars()}
                <small aria-hidden="true">{rest()}</small>
              </p>
              <Show
                when={earnedNow() !== undefined}
                fallback={<p class="earn__gain">Updating what you have earned…</p>}
              >
                <p class="earn__gain">
                  <b>{gain(earnedNow() ?? 0)}</b> earned so far
                </p>
              </Show>
              <div class="earn__actions">
                <a class="earn__btn earn__btn--quiet" href={withBase(`${EARN_PAGE}/take`)}>
                  Take out
                </a>
                <a class="earn__btn" href={withBase(`${EARN_PAGE}/add`)}>
                  Add money
                </a>
              </div>
            </section>
            <p class="fam__foot">
              At today's rate, that is about {usd(savedNow() * rateNow())} more in a year.
            </p>
            <Show when={moves().length}>
              <h2 class="fam__caption">Your moves</h2>
              <div class="tx-group-card earn__moves">
                <For each={moves()}>{(tx) => <TxRow tx={tx} />}</For>
              </div>
            </Show>
          </Match>

          <Match when={earn() || earnProblem() === 'no-wallet'}>
            <section class="earn__hero">
              <h2 class="fam__hero-title">Your dollars can grow</h2>
              <p class="fam__hero-text">
                <Show when={rateNow()} fallback="Earn interest every second. Take it out anytime.">
                  Earn about {percent()} a year, every second. Take it out anytime.
                </Show>
              </p>
            </section>
            <Show when={rateNow()}>
              <LimitPicker
                label="If you add"
                name="Amount to try"
                amount={amount()}
                onAmount={setAmount}
              />
              <div class="earn__would">
                <span>In a year you could earn about</span>
                <b>{usd(Number(amount()) * rateNow())}</b>
              </div>
            </Show>
            <Show when={open()} fallback={<p class="fam__foot">Earn isn't taking new money right now.</p>}>
              <a
                class="ob__confirm fam__link-btn"
                href={withBase(`${EARN_PAGE}/add${Number(amount()) ? `?amount=${amount()}` : ''}`)}
              >
                Start earning
              </a>
            </Show>
          </Match>

          <Match when={earnProblem()}>
            <p class="fam__none" role="alert">
              We couldn't load your savings. Your money is safe. Try again soon.
            </p>
          </Match>
          <Match when={true}>
            <div class="earn__card earn__card--wait" aria-label="Loading" />
          </Match>
        </Switch>

        <h2 class="fam__caption">Good to know</h2>
        <ul class="fam__points earn__facts">
          <For each={FACTS}>
            {(fact) => (
              <li>
                <span class="fam__point-ic">
                  <PhIcon name={fact.icon} size={20} />
                </span>
                <span class="fam__names">
                  <span class="fam__name">{fact.title}</span>
                  <span class="fam__sub">{fact.text}</span>
                </span>
              </li>
            )}
          </For>
        </ul>
      </div>
    </main>
  );
}
