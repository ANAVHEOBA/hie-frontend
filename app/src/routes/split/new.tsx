import { For, Show, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { useNavigate } from '@solidjs/router';
import ApproveSheet, { type Approval } from '../../components/family/ApproveSheet';
import LimitPicker from '../../components/family/LimitPicker';
import { inNaira, loadRate, usd } from '../../lib/family';
import {
  MAX_PEOPLE,
  MIN_SHARE,
  SPLIT_PAGE,
  prepareSplit,
  shareOf,
  shareSplit,
  type SplitLink,
} from '../../lib/split';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { withBase } from '../../lib/base';
import '../send/bank.css';
import '../../components/family/family.css';
import '../../components/split/split.css';

const LASTS = [
  { days: 1, tab: '1 day' },
  { days: 3, tab: '3 days' },
  { days: 7, tab: '7 days' },
];

export default function NewSplit() {
  const navigate = useNavigate();
  const [amount, setAmount] = createSignal('');
  const [people, setPeople] = createSignal(5);
  const [days, setDays] = createSignal(1);
  const [reference, setReference] = createSignal('');
  const [approval, setApproval] = createSignal<Approval | undefined>(undefined);
  const [link, setLink] = createSignal<SplitLink | undefined>(undefined);

  onSettled(() => {
    loadRate();
    void refreshBalance();
  });

  const each = () => shareOf(amount(), people());
  const tooMuch = () => Number(amount()) > usdcAmount();
  const tooSmall = () => Number(amount()) > 0 && each() < MIN_SHARE;
  const step = (by: number) => setPeople(Math.min(MAX_PEOPLE, Math.max(2, people() + by)));

  function review() {
    const share = usd(each());
    const count = people();
    // What doesn't divide into whole cents stays in the wallet.
    const total = usd((Math.round(each() * 100) * count) / 100);
    const lasts = LASTS.find((item) => item.days === days())!.tab;
    const input = { amountUsdc: amount(), people: count, reference: reference(), days: days() };
    setApproval({
      title: `Share ${total}?`,
      text: `The first ${count} people to join get ${share} each. Hie pays them from your wallet, never more than ${total}. Nothing leaves until someone joins.`,
      rows: [
        { label: 'Each person', value: share },
        { label: 'People', value: String(count) },
        { label: 'Link works for', value: lasts },
        { label: 'Fee', value: 'Free' },
      ],
      button: 'Create link',
      prepare: () => prepareSplit(input, setLink),
      doing: 'Creating your link',
      done: { title: 'Your link is ready', text: `Send it to anyone. ${share} each, for ${count} people.` },
      next: {
        label: 'Share link',
        run: () => {
          const made = link();
          if (made) void shareSplit(made, share);
        },
      },
    });
  }

  return (
    <main class="ob fam">
      <Title>New split · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <a class="ob__back" href={withBase(SPLIT_PAGE)} aria-label="Back">
            ‹
          </a>
          <h1 class="ob__bar-title">Split Pay</h1>
        </header>

        <LimitPicker
          label="How much altogether?"
          name="Total in dollars"
          amount={amount()}
          onAmount={setAmount}
        />
        <Show when={tooMuch()}>
          <p class="fam__allow fam__allow--over">You have {usd(usdcAmount())} in your wallet.</p>
        </Show>

        <div class="ob__field-card spl__people spl__block">
          <span class="fam__names">
            <span class="fam__name">How many people?</span>
            <span class="fam__sub">Up to {MAX_PEOPLE}</span>
          </span>
          <div class="spl__stepper">
            <button type="button" aria-label="Fewer people" disabled={people() <= 2} onClick={() => step(-1)}>
              −
            </button>
            <input
              class="spl__count"
              aria-label="Number of people"
              inputmode="numeric"
              value={people()}
              onChange={(event) => {
                const typed = Math.floor(Number(event.currentTarget.value)) || 2;
                const next = Math.min(MAX_PEOPLE, Math.max(2, typed));
                event.currentTarget.value = String(next);
                setPeople(next);
              }}
            />
            <button
              type="button"
              aria-label="More people"
              disabled={people() >= MAX_PEOPLE}
              onClick={() => step(1)}
            >
              +
            </button>
          </div>
        </div>

        <div class="spl__each">
          <p class="fam__sub">Each person gets</p>
          <p class="spl__each-amount">{usd(each())}</p>
          <p class="fam__sub">{inNaira(each()) || ' '}</p>
        </div>

        <div class="fam__periods" role="group" aria-label="How long the link works">
          <For each={LASTS}>
            {(item) => (
              <button
                class={{ fam__period: true, 'fam__period--on': days() === item.days }}
                type="button"
                aria-pressed={days() === item.days ? 'true' : 'false'}
                onClick={() => setDays(item.days)}
              >
                {item.tab}
              </button>
            )}
          </For>
        </div>

        <div class="ob__field-card spl__block">
          <p class="ob__amount-label">What is it for?</p>
          <input
            class="ob__field-input fam__name-input"
            aria-label="What is it for"
            placeholder="Tunde's birthday, lunch…  (Optional)"
            maxlength="60"
            value={reference()}
            onInput={(event) => setReference(event.currentTarget.value)}
          />
          <p class="ob__cat-hint">Everyone with the link sees this</p>
        </div>

        <button
          class="ob__confirm"
          type="button"
          disabled={each() < MIN_SHARE || tooMuch()}
          onClick={() => review()}
        >
          Continue
        </button>
        <Show when={tooSmall()}>
          <p class="ob__tips">Each person should get at least $0.10.</p>
        </Show>
      </div>
      <ApproveSheet
        approval={approval()}
        onClose={() => setApproval(undefined)}
        onDone={() => navigate(withBase(`${SPLIT_PAGE}/${link()?.id ?? ''}`), { replace: true })}
      />
    </main>
  );
}
