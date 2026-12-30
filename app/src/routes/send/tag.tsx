import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import { useSearchParams } from '@solidjs/router';
import Avatar from '../../components/Avatar';
import ScanSheet from '../../components/send/ScanSheet';
import TransferPage from '../../components/send/TransferPage';
import { QrIcon } from '../../components/send/parts';
import {
  TransferApiError,
  findPerson,
  listPeople,
  readTag,
  type Contact,
  type Person,
} from '../../lib/transfers';

// Transfer To Hie Tag — OPay's "Transfer To OPay Account", screen for screen
// (opayflowusername/IMG_1181-1185), on Hie's tokens. This is the first half,
// finding the person; TransferPage does the rest:
//
//   1181  recipient  free banner · boxed input + QR · Suggested Recipient ·
//                    Recents / Connections with search
//   1182  results    drop over the page as you type, the match highlighted
//
// Left out: "Use Payment PIN" (only the passkey can sign for the wallet) and
// the Business badge (Hie has no business accounts).

const LOOKUP_DELAY_MS = 300;
const RECENTS = 10;

export default function TransferToTag() {
  const [query, setQuery] = useSearchParams();

  const [people, setPeople] = createSignal<Contact[]>([]);
  const [tab, setTab] = createSignal<'recents' | 'connections'>('recents');
  const [filtering, setFiltering] = createSignal(false);
  const [filter, setFilter] = createSignal('');
  const [scanOpen, setScanOpen] = createSignal(false);

  const [typed, setTyped] = createSignal('');
  const [found, setFound] = createSignal<Person | undefined>(undefined);
  const [looking, setLooking] = createSignal(false);
  const [lookupNote, setLookupNote] = createSignal('');

  const [payee, setPayee] = createSignal<Person | undefined>(undefined);
  onSettled(() => {
    void listPeople().then(setPeople, () => {});
    const to = readTag(String(query.to ?? ''));
    if (to) setTyped(to);
    if (query.scan) setScanOpen(true);
    if (query.to || query.scan) setQuery({ to: undefined, scan: undefined }, { replace: true });
  });

  /* ---- finding people ---- */

  const known = () => {
    const text = typed().trim().replace(/^@/, '').toLowerCase();
    if (!text) return [];
    return people().filter((person) => person.tag.toLowerCase().includes(text));
  };
  /** People you know first, then whoever owns exactly this tag. */
  const results = (): Person[] => {
    const exact = found();
    const mine = known().slice(0, 5);
    return !exact || mine.some((person) => person.tag === exact.tag) ? mine : [...mine, exact];
  };

  createEffect(
    () => typed(),
    (text) => {
      setFound(undefined);
      setLookupNote('');
      const tag = readTag(text);
      setLooking(Boolean(tag));
      if (!tag) return;
      let stale = false;
      const timer = setTimeout(() => {
        findPerson(tag).then(
          (person) => {
            if (stale) return;
            setLooking(false);
            setFound(person);
            if (!person) setLookupNote('Nobody has that Hie tag.');
          },
          (error: unknown) => {
            if (stale) return;
            setLooking(false);
            setLookupNote(
              error instanceof TransferApiError ? error.message : "Couldn't search. Try again.",
            );
          },
        );
      }, LOOKUP_DELAY_MS);
      return () => {
        stale = true;
        clearTimeout(timer);
      };
    },
  );

  const suggested = () =>
    people()
      .filter((person) => person.sent_count > 0)
      .toSorted((a, b) => b.sent_count - a.sent_count)[0];

  const listed = () => {
    const text = filter().trim().replace(/^@/, '').toLowerCase();
    const matches = people().filter((person) => person.tag.toLowerCase().includes(text));
    return tab() === 'recents'
      ? matches.slice(0, RECENTS)
      : matches.toSorted((a, b) => a.tag.localeCompare(b.tag));
  };

  return (
    <TransferPage
      title="Transfer To Hie Tag"
      payee={payee()}
      onChange={() => setPayee(undefined)}
    >
            <p class="tg__banner">
              <span class="tg__banner-ic">$</span>
              Instant, Zero Issues, Free
            </p>

            <section class="tg__card tg__card--find">
              <p class="tg__heading">Recipient Account</p>
              <div class="tg__find">
                <div class="tg__box">
                  <input
                    class="tg__input"
                    aria-label="Hie tag"
                    placeholder="Enter Hie tag"
                    autocapitalize="none"
                    autocomplete="off"
                    autocorrect="off"
                    spellcheck="false"
                    maxlength="40"
                    value={typed()}
                    onInput={(event) => setTyped(event.currentTarget.value)}
                  />
                  <Show when={typed()}>
                    <button
                      class="ob__clear tg__clear"
                      type="button"
                      aria-label="Clear"
                      onClick={() => setTyped('')}
                    >
                      ×
                    </button>
                  </Show>
                </div>
                <Show when={!typed()}>
                  <button
                    class="tg__qr"
                    type="button"
                    aria-label="Scan or show a code"
                    onClick={() => setScanOpen(true)}
                  >
                    <QrIcon />
                  </button>
                </Show>
              </div>
              <Show when={typed()}>
                <div class="tg__results">
                  <For each={results()}>
                    {(person) => (
                      <button class="tg__result" type="button" onClick={() => setPayee(person)}>
                        <Avatar name={person.tag} seed={person.tag} size={44} />
                        <span class="tg__who">
                          <span class="tg__name">
                            <Marked text={`@${person.tag}`} find={typed()} />
                          </span>
                          <span class="tg__tag">Hie user</span>
                        </span>
                      </button>
                    )}
                  </For>
                  <Show when={results().length === 0}>
                    <p class="tg__results-note" role="status">
                      {looking()
                        ? 'Searching…'
                        : lookupNote() || 'Type the full Hie tag, like @bola.'}
                    </p>
                  </Show>
                </div>
              </Show>
            </section>

            <Show when={suggested()}>
              {(person) => (
                <section class="tg__card">
                  <p class="tg__heading">Suggested Recipient</p>
                  <button class="tg__suggested" type="button" onClick={() => setPayee(person())}>
                    <Avatar name={person().tag} seed={person().tag} size={44} />
                    <span class="tg__who">
                      <span class="tg__name">@{person().tag}</span>
                      <span class="tg__tag">Hie user</span>
                    </span>
                  </button>
                </section>
              )}
            </Show>

            <section class="tg__card tg__card--list">
              <div class="tg__tabs">
                <button
                  class={{ tg__tab: true, 'tg__tab--on': tab() === 'recents' }}
                  type="button"
                  onClick={() => setTab('recents')}
                >
                  Recents
                </button>
                <button
                  class={{ tg__tab: true, 'tg__tab--on': tab() === 'connections' }}
                  type="button"
                  onClick={() => setTab('connections')}
                >
                  Connections
                </button>
                <button
                  class="tg__search-btn"
                  type="button"
                  aria-label="Search this list"
                  aria-expanded={filtering() ? "true" : "false"}
                  onClick={() => {
                    setFilter('');
                    setFiltering(!filtering());
                  }}
                >
                  <SearchIcon />
                </button>
              </div>
              <Show when={filtering()}>
                <input
                  class="ob__search tg__filter"
                  aria-label="Search this list"
                  placeholder="Enter search content"
                  value={filter()}
                  onInput={(event) => setFilter(event.currentTarget.value)}
                />
              </Show>
              <For each={listed()}>
                {(person) => (
                  <button class="tg__row" type="button" onClick={() => setPayee(person)}>
                    <Avatar name={person.tag} seed={person.tag} size={40} />
                    <span class="tg__who">
                      <span class="tg__name">@{person.tag}</span>
                      <span class="tg__tag">Hie user</span>
                    </span>
                  </button>
                )}
              </For>
              <Show when={listed().length === 0}>
                <p class="tg__empty">
                  {filter() ? 'No one matches that.' : 'People you pay will show up here.'}
                </p>
              </Show>
            </section>
        <ScanSheet
          open={scanOpen()}
          onClose={() => setScanOpen(false)}
          onRead={(tag) => {
            setScanOpen(false);
            setTyped(tag);
          }}
        />
    </TransferPage>
  );
}

/** OPay colours the part of a result that matches what you typed. */
function Marked(props: { text: string; find: string }) {
  const parts = () => {
    const find = props.find.trim().replace(/^@/, '').toLowerCase();
    const at = find ? props.text.toLowerCase().indexOf(find) : -1;
    return at < 0
      ? { before: props.text, hit: '', after: '' }
      : {
          before: props.text.slice(0, at),
          hit: props.text.slice(at, at + find.length),
          after: props.text.slice(at + find.length),
        };
  };
  return (
    <>
      {parts().before}
      <mark class="tg__mark">{parts().hit}</mark>
      {parts().after}
    </>
  );
}

const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" class="tg__line" aria-hidden="true">
    <path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13ZM15.5 15.5 20 20" />
  </svg>
);
