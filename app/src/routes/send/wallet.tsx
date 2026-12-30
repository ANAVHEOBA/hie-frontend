import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import Avatar from '../../components/Avatar';
import ScanSheet from '../../components/send/ScanSheet';
import TransferPage from '../../components/send/TransferPage';
import { QrIcon } from '../../components/send/parts';
import {
  checkAddress,
  listSaved,
  readAddress,
  removeSaved,
  saveAddress,
  type SavedAddress,
} from '../../lib/crypto';
import { payeeName, shortAddress, type Payee } from '../../lib/transfers';

// Send USDC to a Stellar wallet outside Hie. Paste, scan or pick a saved
// address; the server checks it can receive USDC before an amount is asked
// for, because a wrong address can't be undone. TransferPage does the rest.

const CHECK_DELAY_MS = 300;

export default function SendToWallet() {
  const [typed, setTyped] = createSignal('');
  const [found, setFound] = createSignal<Payee | undefined>(undefined);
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
    () => typed(),
    (text) => {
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

  const named = (address?: string) => saved().find((item) => item.address === address)?.label;

  function choose(to: Payee) {
    setLabel('');
    setPayee({ ...to, label: named(to.address) });
  }

  async function paste() {
    try {
      setTyped(await navigator.clipboard.readText());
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
      title="Send To Crypto Wallet"
      payee={payee()}
      onChange={() => setPayee(undefined)}
      onApproved={(to) => {
        const name = label().trim();
        if (name && to.address) void saveAddress(to.address, name).catch(() => {});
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
              onInput={(event) => setTyped(event.currentTarget.value)}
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
              aria-label="Scan a code"
              onClick={() => setScanOpen(true)}
            >
              <QrIcon />
            </button>
          </Show>
        </div>
        <Show when={found()}>
          {(to) => (
            <button class="tg__suggested tg__found" type="button" onClick={() => choose(to())}>
              <Avatar
                name={to().tag ?? named(to().address) ?? 'W'}
                seed={to().tag ?? to().address}
                size={44}
              />
              <span class="tg__who">
                <span class="tg__name">
                  {payeeName({ ...to(), label: named(to().address) })}
                </span>
                <span class="tg__tag">
                  {to().tag ? 'This wallet is on Hie' : 'Ready to receive USDC'}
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
        Don't send to an exchange like Binance or Bybit. They need a memo, which Hie can't add yet,
        and your money could get stuck.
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
                  setTyped(item.address);
                  window.scrollTo(0, 0);
                }}
              >
                <Avatar name={item.label} seed={item.address} size={40} />
                <span class="tg__who">
                  <span class="tg__name">{item.label}</span>
                  <span class="tg__tag">{shortAddress(item.address)}</span>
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
        onRead={(address) => {
          setScanOpen(false);
          setTyped(address);
        }}
      />
    </TransferPage>
  );
}
