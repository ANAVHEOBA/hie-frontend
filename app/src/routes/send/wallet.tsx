import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import Avatar from '../../components/Avatar';
import ScanSheet from '../../components/send/ScanSheet';
import TransferPage from '../../components/send/TransferPage';
import { QrIcon } from '../../components/send/parts';
import {
  checkAddress,
  isMemoId,
  listSaved,
  memoFits,
  readAddress,
  readLinkMemo,
  removeSaved,
  saveAddress,
  type CheckedAddress,
  type SavedAddress,
} from '../../lib/crypto';
import { payeeName, shortAddress, type Payee } from '../../lib/transfers';

// Send USDC to a Stellar wallet outside Hie. Paste, scan or pick a saved
// address; the server checks it can receive USDC before an amount is asked
// for, because a wrong address can't be undone. TransferPage does the rest.

const CHECK_DELAY_MS = 300;

export default function SendToWallet() {
  const [typed, setTyped] = createSignal('');
  const [found, setFound] = createSignal<CheckedAddress | undefined>(undefined);
  const [picked, setPicked] = createSignal<SavedAddress | undefined>(undefined);
  const [memo, setMemo] = createSignal('');
  /** Only when the user, or the wallet's own link, chose one. */
  const [memoKind, setMemoKind] = createSignal<'text' | 'id' | undefined>(undefined);
  const [checking, setChecking] = createSignal(false);
  const [problem, setProblem] = createSignal('');
  const [scanOpen, setScanOpen] = createSignal(false);
  const [saved, setSaved] = createSignal<SavedAddress[]>([]);

  const [payee, setPayee] = createSignal<Payee | undefined>(undefined);
  const [label, setLabel] = createSignal('');

  const loadSaved = () => listSaved().then(setSaved, () => {});
  onSettled(() => {
    void loadSaved();
  });

  createEffect(
    () => ({ text: typed(), from: picked() }),
    ({ text, from }) => {
      const link = readLinkMemo(text);
      setMemo(from?.memo ?? link?.memo ?? '');
      setMemoKind(from?.memo_type === 'text' || from?.memo_type === 'id' ? from.memo_type : link?.type);
      setFound(undefined);
      setProblem('');
      const address = readAddress(text);
      setChecking(Boolean(address));
      if (!address) return;
      let stale = false;
      const timer = setTimeout(() => {
        checkAddress(address).then(
          (result) => {
            if (stale) return;
            setChecking(false);
            setFound(result);
          },
          (error: unknown) => {
            if (stale) return;
            setChecking(false);
            setProblem(error instanceof Error ? error.message : "Couldn't check that address.");
          },
        );
      }, CHECK_DELAY_MS);
      return () => {
        stale = true;
        clearTimeout(timer);
      };
    },
  );

  /** Typed, pasted or scanned: no longer the saved address they picked. */
  function enter(text: string) {
    setPicked(undefined);
    setTyped(text);
  }

  /** The number inside an M… address, which isn't the user's to edit. */
  const builtIn = () =>
    found()?.memo ?? (picked()?.memo_type === 'muxed' ? picked()!.memo : undefined);
  const takesMemo = () => Boolean(found()?.address?.startsWith('G')) && !found()?.tag && !builtIn();
  const memoType = () => {
    const text = memo().trim();
    return isMemoId(text) ? (memoKind() ?? 'id') : 'text';
  };
  const memoProblem = () => {
    const text = memo().trim();
    if (!takesMemo()) return '';
    if (!text) return found()?.memoRequired ? 'This wallet needs a memo.' : '';
    return memoFits(text) ? '' : 'A memo has 28 characters at most. Copy it again.';
  };

  /** Everything known about who is being paid, memo and saved name included. */
  const recipient = (): Payee | undefined => {
    const to = found();
    if (!to) return undefined;
    const inside = builtIn();
    const text = takesMemo() ? memo().trim() : '';
    const full: Payee = {
      tag: to.tag,
      address: to.address,
      ...(inside ? { memo: inside, memoType: 'muxed' as const } : {}),
      ...(text ? { memo: text, memoType: memoType() } : {}),
    };
    const known = saved().find(
      (item) => item.address === full.address && item.memo === (full.memo ?? ''),
    );
    return { ...full, label: known?.label };
  };

  function choose() {
    const to = recipient();
    if (!to || memoProblem()) return;
    setLabel('');
    setPayee(to);
  }

  async function paste() {
    try {
      enter(await navigator.clipboard.readText());
    } catch {
      setProblem('Your browser blocked Paste. Hold the box and paste it there.');
    }
  }

  function remove(item: SavedAddress) {
    setSaved(saved().filter((other) => other.id !== item.id));
    void removeSaved(item.id).catch(() => loadSaved());
  }

  return (
    <TransferPage
      title="Send to crypto wallet"
      payee={payee()}
      onChange={() => setPayee(undefined)}
      onApproved={(to) => {
        const name = label().trim();
        if (name && to.address) void saveAddress(to, name).catch(() => {});
      }}
      extra={
        <Show when={payee() && !payee()!.tag && !payee()!.label}>
          <div class="ob__field-card">
            <p class="ob__amount-label">Save this address</p>
            <input
              class="ob__field-input"
              aria-label="Name for this address"
              placeholder="Give it a name, like My LOBSTR  (Optional)"
              maxlength="30"
              value={label()}
              onInput={(event) => setLabel(event.currentTarget.value)}
            />
          </div>
        </Show>
      }
    >
      <p class="tg__banner">
        <span class="tg__banner-ic">$</span>
        USDC on Stellar only
      </p>

      <section class="tg__card tg__card--find">
        <p class="tg__heading">Wallet Address</p>
        <div class="tg__find">
          <div class="tg__box">
            <input
              class="tg__input"
              aria-label="Stellar address"
              placeholder="Stellar address"
              autocapitalize="none"
              autocomplete="off"
              autocorrect="off"
              spellcheck="false"
              value={typed()}
              onInput={(event) => enter(event.currentTarget.value)}
            />
            <Show
              when={typed()}
              fallback={
                <button class="tg__paste" type="button" onClick={() => void paste()}>
                  Paste
                </button>
              }
            >
              <button
                class="ob__clear tg__clear"
                type="button"
                aria-label="Clear"
                onClick={() => enter('')}
              >
                ×
              </button>
            </Show>
          </div>
          <Show when={!typed()}>
            <button
              class="tg__qr"
              type="button"
              aria-label="Scan a code"
              onClick={() => setScanOpen(true)}
            >
              <QrIcon />
            </button>
          </Show>
        </div>
        <Show when={takesMemo()}>
          <div class="tg__memo">
            <p class="tg__heading">
              Memo {found()?.memoRequired ? '(required)' : '(needed for exchanges)'}
            </p>
            <input
              class="tg__input"
              aria-label="Memo"
              placeholder="Memo from the exchange"
              autocapitalize="none"
              autocomplete="off"
              autocorrect="off"
              spellcheck="false"
              value={memo()}
              onInput={(event) => setMemo(event.currentTarget.value)}
            />
            <Show when={isMemoId(memo().trim())}>
              <div class="tg__memo-kinds">
                <span class="tg__tag">Memo type</span>
                <For each={['id', 'text'] as const}>
                  {(kind) => (
                    <button
                      class={{ ob__chip: true, 'tg__memo-kind--on': memoType() === kind }}
                      type="button"
                      aria-pressed={memoType() === kind ? 'true' : 'false'}
                      onClick={() => setMemoKind(kind)}
                    >
                      {kind === 'id' ? 'ID' : 'Text'}
                    </button>
                  )}
                </For>
              </div>
              <p class="tg__check">If the exchange doesn't say which type, leave it on ID.</p>
            </Show>
            <Show when={memoProblem()}>
              <p class="tg__check tg__check--bad" role="status">
                {memoProblem()}
              </p>
            </Show>
          </div>
        </Show>
        <Show when={recipient()}>
          {(to) => (
            <button
              class="tg__suggested tg__found"
              type="button"
              disabled={Boolean(memoProblem())}
              onClick={() => choose()}
            >
              <Avatar
                name={to().tag ?? to().label ?? 'W'}
                seed={to().tag ?? to().address}
                size={44}
              />
              <span class="tg__who">
                <span class="tg__name">
                  {payeeName(to())}
                </span>
                <span class="tg__tag">
                  {to().tag
                    ? 'This wallet is on Hie'
                    : to().memoType === 'muxed'
                      ? `Memo ${to().memo} is inside this address`
                      : 'Ready to receive USDC'}
                </span>
              </span>
              <span class="tg__go">Next ›</span>
            </button>
          )}
        </Show>
        <Show when={checking() || problem()}>
          <p class={{ tg__check: true, 'tg__check--bad': Boolean(problem()) }} role="status">
            {problem() || 'Checking the address…'}
          </p>
        </Show>
      </section>

      <p class="tg__warning">
        Sending to an exchange? Check that it accepts USDC on Stellar, and copy its memo too. Without
        the memo, your money could get stuck.
      </p>

      <section class="tg__card tg__card--list">
        <p class="tg__heading">Saved Addresses</p>
        <For each={saved()}>
          {(item) => (
            <div class="tg__saved">
              <button
                class="tg__row"
                type="button"
                onClick={() => {
                  // Checked again: a wallet can stop accepting USDC.
                  setPicked(item);
                  setTyped(item.address);
                  window.scrollTo(0, 0);
                }}
              >
                <Avatar name={item.label} seed={item.address} size={40} />
                <span class="tg__who">
                  <span class="tg__name">{item.label}</span>
                  <span class="tg__tag">
                    {shortAddress(item.address)}
                    {item.memo && ` · Memo ${item.memo}`}
                  </span>
                </span>
              </button>
              <button
                class="tg__remove"
                type="button"
                aria-label={`Remove ${item.label}`}
                onClick={() => remove(item)}
              >
                ×
              </button>
            </div>
          )}
        </For>
        <Show when={saved().length === 0}>
          <p class="tg__empty">Name a wallet when you pay it and it will show up here.</p>
        </Show>
      </section>

      <ScanSheet
        wallet
        open={scanOpen()}
        onClose={() => setScanOpen(false)}
        onRead={(text) => {
          setScanOpen(false);
          enter(text);
        }}
      />
    </TransferPage>
  );
}
