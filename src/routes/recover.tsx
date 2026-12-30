import { Title } from '@solidjs/meta';
import { createSignal, For, Match, Show, Switch } from 'solid-js';
import {
  reconfigApprove,
  reconfigPrepare,
  WebauthnError,
  type ReconfigState,
} from '../lib/webauthn';

// One-time wallet recovery page.
//
// A second device was added into the wallet's shared signer rule, which turned
// it into 2-of-2 — every payment needed both keys. This page fixes it so each
// key can pay on its own.
//
//   Step 1 (the 2-of-2 approval): approve here in BOTH places — in Brave on
//          the computer (the original key) AND on your phone (the prod site).
//   Step 2 (the easy one): approve once in Brave.
//
// Open the SAME page on each device. It coordinates the two signatures through
// the server, and nothing moves on-chain unless the approval is valid.

export default function RecoverPage() {
  const [state, setState] = createSignal<ReconfigState | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [working, setWorking] = createSignal(false);
  const [error, setError] = createSignal('');
  const [hashes, setHashes] = createSignal<string[]>([]);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      setState(await reconfigPrepare());
    } catch (e) {
      setError(e instanceof WebauthnError ? e.message : 'Could not load recovery status.');
    } finally {
      setLoading(false);
    }
  }

  async function approve() {
    const current = state();
    if (!current?.publicKey) return;
    setWorking(true);
    setError('');
    try {
      const next = await reconfigApprove(current.publicKey);
      setState(next);
      if (next.tx_hash) setHashes((h) => [...h, next.tx_hash as string]);
      // Step advanced (no challenge handed back) but not finished — pull the
      // next step's challenge so this device can keep going.
      if (!next.done && !next.publicKey) await refresh();
    } catch (e) {
      setError(e instanceof WebauthnError ? e.message : 'Approval failed.');
    } finally {
      setWorking(false);
    }
  }

  // One-shot client load. (Solid 2.0's createEffect is two-argument; a
  // one-shot side effect is just called directly, guarded off the server.)
  if (typeof window !== 'undefined') {
    void refresh();
  }

  const box = {
    'max-width': '34rem',
    margin: '0 auto',
    padding: '3rem 1.25rem',
    'font-family': 'system-ui, sans-serif',
    color: '#111',
  } as const;

  return (
    <main style={box}>
      <Title>Wallet recovery · Hie</Title>
      <h1 style={{ 'font-size': '1.4rem', 'margin-bottom': '0.5rem' }}>Wallet recovery</h1>
      <p style={{ color: '#555', 'line-height': '1.5', 'margin-bottom': '1.25rem' }}>
        This gives each of your keys its own rule, so either can approve a payment
        on its own. Open this page in <strong>Brave on the computer</strong> and on
        your <strong>phone</strong>, and approve when asked on each.
      </p>

      <Switch>
        <Match when={loading()}>
          <p style={{ color: '#555' }}>Loading recovery status…</p>
        </Match>

        <Match when={state()?.done}>
          <div
            style={{
              padding: '1rem',
              background: '#ecfdf3',
              border: '1px solid #a6f4c5',
              'border-radius': '0.65rem',
            }}
          >
            <strong>Done.</strong> Each key can now pay on its own. You can close this
            page and try a withdrawal from your phone.
          </div>
        </Match>

        <Match when={state()}>
          <div
            style={{
              padding: '0.9rem 1rem',
              background: '#f3f4f6',
              'border-radius': '0.65rem',
              'margin-bottom': '1.25rem',
              'line-height': '1.45',
            }}
          >
            {state()?.message}
          </div>

          <button
            type="button"
            onClick={() => void approve()}
            disabled={working() || !state()?.publicKey}
            style={{
              padding: '0.85rem 1.25rem',
              'font-size': '1rem',
              'border-radius': '0.65rem',
              border: 'none',
              background: working() ? '#999' : '#111',
              color: '#fff',
              cursor: working() ? 'default' : 'pointer',
            }}
          >
            {working() ? 'Waiting for approval…' : 'Approve on this device'}
          </button>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={working() || loading()}
            style={{
              'margin-left': '0.75rem',
              padding: '0.85rem 1rem',
              'font-size': '0.95rem',
              'border-radius': '0.65rem',
              border: '1px solid #ccc',
              background: '#fff',
              color: '#111',
              cursor: 'pointer',
            }}
          >
            Refresh
          </button>

          <Show when={state() && (state() as ReconfigState).needed.length > 0}>
            <p style={{ color: '#555', 'margin-top': '1rem', 'font-size': '0.9rem' }}>
              Still waiting on {(state() as ReconfigState).needed.length} key(s) for this
              step. If you've approved here, do the other device too.
            </p>
          </Show>
        </Match>

        <Match when={!state()}>
          <p style={{ color: '#b42318' }}>{error() || 'No recovery in progress.'}</p>
        </Match>
      </Switch>

      <Show when={error() && state()}>
        <p style={{ color: '#b42318', 'margin-top': '1rem' }}>{error()}</p>
      </Show>

      <Show when={hashes().length > 0}>
        <div style={{ 'margin-top': '1.5rem', 'font-size': '0.85rem', color: '#555' }}>
          <strong>Completed:</strong>
          <ul style={{ 'margin-top': '0.4rem', 'padding-left': '1.1rem' }}>
            <For each={hashes()}>
              {(h) => (
                <li style={{ 'word-break': 'break-all' }}>
                  <a
                    href={`https://stellar.expert/explorer/public/tx/${h}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: '#2563eb' }}
                  >
                    {h}
                  </a>
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
    </main>
  );
}
