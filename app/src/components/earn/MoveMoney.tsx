import { Show, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { useNavigate, useSearchParams } from '@solidjs/router';
import ApproveSheet, { type Approval } from '../family/ApproveSheet';
import LimitPicker from '../family/LimitPicker';
import { cleanAmount } from '../send/AmountPad';
import {
  EARN_PAGE,
  MIN_DEPOSIT,
  cents,
  earn,
  percent,
  prepareMove,
  rateNow,
  savedNow,
  watchEarn,
} from '../../lib/earn';
import { loadRate, usd } from '../../lib/family';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { withBase } from '../../lib/base';
import '../../routes/send/bank.css';
import '../family/family.css';
import './earn.css';

// Money into Earn, or back out: an amount, then one approval.

export default function MoveMoney(props: { kind: 'deposit' | 'withdraw' }) {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  // Starts as what they tried in the calculator on the page before.
  const [amount, setAmount] = createSignal(() => cleanAmount(String(query.amount ?? '')));
  const [approval, setApproval] = createSignal<Approval | undefined>(undefined);

  onSettled(() => {
    loadRate();
    void refreshBalance();
    return watchEarn();
  });

  const adding = () => props.kind === 'deposit';
  /** What there is to move, as the page shows it. */
  const have = () => cents(adding() ? usdcAmount() : savedNow());
  const free = () => cents(Number(earn()?.available_usdc ?? 0) + 0.000001);
  const typed = () => Number(amount()) || 0;
  // Not under the open sheet: what they have changes there once it is done.
  const tooMuch = () => !approval() && typed() > have();
  const tooSmall = () => adding() && typed() > 0 && typed() < MIN_DEPOSIT;
  const lentOut = () => !adding() && !tooMuch() && free() < have() && typed() > free();
  const closed = () => adding() && earn()?.state === 'paused';
  const chips = () => {
    const all = have();
    const part = (share: number) => String(cents(all * share));
    return adding()
      ? [
          ...['10', '50', '100'].map((value) => ({ label: `$${value}`, amount: value })),
          { label: 'All', amount: String(all) },
        ]
      : [
          { label: '25%', amount: part(0.25) },
          { label: '50%', amount: part(0.5) },
          { label: '75%', amount: part(0.75) },
          { label: 'All', amount: String(all) },
        ];
  };

  function review() {
    const text = usd(typed());
    if (adding()) {
      const input = { kind: 'deposit' as const, amountUsdc: amount() };
      setApproval({
        title: `Add ${text} to Earn?`,
        text: `${text} moves from your wallet and starts earning. The rate can change, and this money is not insured.`,
        rows: [
          { label: 'Rate today', value: `About ${percent()} a year` },
          { label: 'In a year', value: `About ${usd(typed() * rateNow())} more` },
          { label: 'Fee', value: 'Free' },
        ],
        button: `Add ${text}`,
        prepare: () => prepareMove(input),
        doing: `Adding ${text}`,
        doingText: 'Moving it from your wallet. It usually takes about 5 seconds.',
        done: { title: `${text} is earning`, text: 'It grows every second. Take it out anytime.' },
      });
      return;
    }
    // All of it, with what it makes between now and then.
    const everything = typed() >= have();
    const input = { kind: 'withdraw' as const, amountUsdc: amount(), everything };
    const what = everything ? 'everything' : text;
    setApproval({
      title: `Take out ${what}?`,
      text: everything
        ? `All your savings, about ${text}, go back to your wallet with everything they have earned.`
        : `${text} goes back to your wallet. The rest keeps earning.`,
      rows: [
        { label: 'Left in Earn', value: everything ? '$0' : usd(have() - typed()) },
        { label: 'Fee', value: 'Free' },
      ],
      button: `Take out ${what}`,
      prepare: () => prepareMove(input),
      doing: `Taking out ${what}`,
      doingText: 'Moving it to your wallet. It usually takes about 5 seconds.',
      done: { title: `${text} is back in your wallet`, text: 'You can spend or send it now.' },
    });
  }

  return (
    <main class="ob fam">
      <Title>{adding() ? 'Add to Earn' : 'Take out'} · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <a class="ob__back" href={withBase(EARN_PAGE)} aria-label="Back">
            ‹
          </a>
          <h1 class="ob__bar-title">{adding() ? 'Add to Earn' : 'Take out'}</h1>
        </header>

        <LimitPicker
          label={adding() ? 'How much to add?' : 'How much to take out?'}
          name="Amount in dollars"
          chips={chips()}
          amount={amount()}
          onAmount={setAmount}
        />
        <p class={{ fam__allow: true, 'fam__allow--over': tooMuch() || lentOut() }}>
          {lentOut()
            ? `You can take out ${usd(free())} right now. The rest is lent out, so try again later.`
            : `You have ${usd(have())} in ${adding() ? 'your wallet' : 'Earn'}.`}
        </p>
        <Show when={adding() && typed() > 0 && rateNow() && !tooMuch()}>
          <div class="earn__would">
            <span>In a year you could earn about</span>
            <b>{usd(typed() * rateNow())}</b>
          </div>
        </Show>

        <Show
          when={adding() && tooMuch()}
          fallback={
            <button
              class="ob__confirm"
              type="button"
              disabled={!typed() || tooMuch() || tooSmall() || lentOut() || closed()}
              onClick={() => review()}
            >
              Continue
            </button>
          }
        >
          <a class="ob__confirm fam__link-btn" href={withBase('/deposit')}>
            Add money to your wallet
          </a>
        </Show>
        <Show when={tooSmall()}>
          <p class="ob__tips">The smallest amount to add is $1.</p>
        </Show>
        <Show when={closed()}>
          <p class="ob__tips">Earn isn't taking new money right now. Try again later.</p>
        </Show>
      </div>
      <ApproveSheet
        approval={approval()}
        onClose={() => setApproval(undefined)}
        onDone={() => navigate(withBase(EARN_PAGE), { replace: true })}
      />
    </main>
  );
}
