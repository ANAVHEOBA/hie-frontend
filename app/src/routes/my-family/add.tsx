import { Show, createSignal, onSettled } from 'solid-js';
import { Title } from '@solidjs/meta';
import { useNavigate } from '@solidjs/router';
import Avatar from '../../components/Avatar';
import ApproveSheet, { type Approval } from '../../components/family/ApproveSheet';
import LimitPicker from '../../components/family/LimitPicker';
import FindPerson from '../../components/send/FindPerson';
import { FAMILY_PAGE, loadRate, period, prepareAdd, usd } from '../../lib/family';
import { withBase } from '../../lib/base';
import type { Person } from '../../lib/transfers';
import '../send/bank.css';
import '../../components/family/family.css';

// Adding someone: who -> how much and how often -> one sentence to agree to.
// The same steps as sending money, so there is nothing new to learn.

export default function AddFamily() {
  const navigate = useNavigate();
  const [typed, setTyped] = createSignal('');
  const [person, setPerson] = createSignal<Person | undefined>(undefined);
  const [name, setName] = createSignal('');
  const [amount, setAmount] = createSignal('50');
  const [days, setDays] = createSignal(7);
  const [approval, setApproval] = createSignal<Approval | undefined>(undefined);

  onSettled(() => loadRate());

  const who = () => name().trim() || `@${person()?.tag ?? ''}`;

  function review() {
    const to = person();
    if (!to) return;
    const limit = `${usd(amount())} ${period(days()).every}`;
    const input = { tag: to.tag, name: name(), limitUsdc: amount(), periodDays: days() };
    setApproval({
      title: `Let ${who()} take money?`,
      text: `${who()} can take up to ${limit} from your wallet, without asking you each time. Never more. You can stop it anytime.`,
      rows: [
        { label: 'Hie Tag', value: `@${to.tag}` },
        { label: 'Limit', value: limit },
        { label: 'Fee', value: 'Free' },
      ],
      button: 'Allow',
      prepare: () => prepareAdd(input),
      doing: `Adding ${who()}`,
      done: {
        title: `${who()} is in`,
        text: `They can now take up to ${limit}. It is already on their home screen.`,
      },
      next: { label: 'Tell them', run: () => void tell(limit) },
    });
  }

  return (
    <main class="ob fam">
      <Title>Add someone · Hie</Title>
      <div class="ob__inner">
        <header class="ob__bar">
          <button
            class="ob__back"
            type="button"
            aria-label="Back"
            onClick={() => (person() ? setPerson(undefined) : navigate(withBase(FAMILY_PAGE)))}
          >
            ‹
          </button>
          <h1 class="ob__bar-title">Add someone</h1>
        </header>

        <Show
          when={person()}
          fallback={
            <FindPerson
              heading="Who can take money?"
              suggested="Someone you know"
              typed={typed()}
              onType={setTyped}
              onPick={(picked) => {
                setPerson(picked);
                window.scrollTo(0, 0);
              }}
            />
          }
        >
          {(to) => (
            <>
              <div class="ob__payee">
                <Avatar name={name() || to().tag} seed={to().tag} size={56} />
                <span class="ob__payee-names">
                  <p class="ob__payee-name">{who()}</p>
                  <p class="ob__payee-bank">@{to().tag}</p>
                </span>
              </div>
              <LimitPicker amount={amount()} onAmount={setAmount} days={days()} onDays={setDays} />
              <div class="ob__field-card">
                <p class="ob__amount-label">What do you call them?</p>
                <input
                  class="ob__field-input fam__name-input"
                  aria-label="Name"
                  placeholder="Mum, Dad, Tunde…  (Optional)"
                  maxlength="20"
                  value={name()}
                  onInput={(event) => setName(event.currentTarget.value)}
                />
                <p class="ob__cat-hint">Only you see this</p>
              </div>
              <button
                class="ob__confirm"
                type="button"
                disabled={Number(amount()) < 1}
                onClick={() => review()}
              >
                Continue
              </button>
              <Show when={amount() && Number(amount()) < 1}>
                <p class="ob__tips">The smallest limit is $1.</p>
              </Show>
            </>
          )}
        </Show>
      </div>
      <ApproveSheet
        approval={approval()}
        onClose={() => setApproval(undefined)}
        onDone={() => navigate(withBase('/'))}
      />
    </main>
  );
}

/** Passes the news on through whatever they chat with. */
async function tell(limit: string) {
  const text = `You can now take up to ${limit} from my Hie wallet, with your own passkey. Open Hie to see it.`;
  const url = `${window.location.origin}${withBase('/')}`;
  try {
    if (navigator.share) await navigator.share({ text, url });
    else await navigator.clipboard.writeText(`${text} ${url}`);
  } catch {
    // They closed the share sheet.
  }
}
