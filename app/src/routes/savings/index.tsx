import { For, Match, Show, Switch, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { TxRow } from '../../components/activity/TxRow';
import EarnStage, { EarnMark, EarnTerms } from '../../components/earn/EarnStage';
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

// Before there is a balance: what Earn is, and a calculator. After: the
// balance, what it has made, and the moves.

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
    <main class="ob fam earn">
      <Title>Earn · Hie</Title>
      <div class="ob__inner">
        <EarnStage>
          <Switch>
            <Match when={hasSavings()}>
              <section class="earn__top" aria-label="Your savings">
                <h1 class="earn__label">Your savings · about {percent()} a year</h1>
                <p class="earn__balance">
                  {dollars()}
                  <small aria-hidden="true">{rest()}</small>
                </p>
              </section>
              <div class="earn__actions">
                <a class="earn__btn earn__btn--quiet" href={withBase(`${EARN_PAGE}/take`)}>
                  Take out
                </a>
                <a class="earn__btn" href={withBase(`${EARN_PAGE}/add`)}>
                  Add money
                </a>
              </div>
              <div class="earn__tiles">
                <div class="earn__glass earn__tile">
                  <EarnMark name="clock" />
                  <Show
                    when={earnedNow() !== undefined}
                    fallback={<span>Updating what you have earned…</span>}
                  >
                    <span>Earned all time</span>
                    <b>{gain(earnedNow() ?? 0)}</b>
                  </Show>
                </div>
                <div class="earn__glass earn__tile">
                  <EarnMark name="calendar" />
                  <span>In a year, about</span>
                  <b>{gain(savedNow() * rateNow())}</b>
                </div>
              </div>
              <EarnTerms />
              <Show when={moves().length}>
                <h2 class="fam__caption">Your moves</h2>
                <div class="tx-group-card earn__moves">
                  <For each={moves()}>{(tx) => <TxRow tx={tx} />}</For>
                </div>
              </Show>
            </Match>

            <Match when={earn() || earnProblem() === 'no-wallet'}>
              <section class="earn__top">
                <h1 class="earn__headline">Earn interest, every second</h1>
              </section>
              <EarnTerms />
              <Show
                when={open()}
                fallback={<p class="fam__foot">Earn isn't taking new money right now.</p>}
              >
                <a
                  class="ob__confirm fam__link-btn earn__start"
                  href={withBase(
                    `${EARN_PAGE}/add${Number(amount()) ? `?amount=${amount()}` : ''}`,
                  )}
                >
                  Start earning
                </a>
              </Show>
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
            </Match>

            <Match when={earnProblem()}>
              <section class="earn__top">
                <h1 class="earn__headline">Earn</h1>
              </section>
              <p class="fam__none" role="alert">
                We couldn't load your savings. Your money is safe. Try again soon.
              </p>
            </Match>
            <Match when={true}>
              <section class="earn__top" aria-label="Loading" />
            </Match>
          </Switch>
        </EarnStage>
      </div>
    </main>
  );
}
