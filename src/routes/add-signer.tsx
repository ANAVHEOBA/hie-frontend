import { Title } from '@solidjs/meta';
import { createSignal, Match, Switch } from 'solid-js';
import { addSignerForOtherDevice, WebauthnError } from '../lib/webauthn';

// Rescue / device-enrollment page. Open this in the browser that HOLDS the
// passkey already controlling the wallet (the original device). Approving here
// adds the account's other passkey (e.g. a phone) as an on-chain signer, so
// that device can authorize payments too.
//
// It must be approved by the current signer, because that is the only key with
// authority to add another — the whole point of a passkey smart wallet.

type State = 'idle' | 'working' | 'done' | 'error';

export default function AddSignerPage() {
  const [state, setState] = createSignal<State>('idle');
  const [message, setMessage] = createSignal('');
  const [txHash, setTxHash] = createSignal('');

  async function run() {
    setState('working');
    setMessage('');
    try {
      const { txHash } = await addSignerForOtherDevice();
      setTxHash(txHash);
      setState('done');
    } catch (error) {
      setState('error');
      setMessage(
        error instanceof WebauthnError
          ? error.message
          : 'Something went wrong adding the signer.',
      );
    }
  }

  return (
    <main
      style={{
        'max-width': '34rem',
        margin: '0 auto',
        padding: '3rem 1.25rem',
        'font-family': 'system-ui, sans-serif',
        color: '#111',
      }}
    >
      <Title>Enable payments on another device · Hie</Title>
      <h1 style={{ 'font-size': '1.4rem', 'margin-bottom': '0.5rem' }}>
        Enable payments on your other device
      </h1>
      <p style={{ color: '#555', 'line-height': '1.5', 'margin-bottom': '1.5rem' }}>
        Approve with the passkey on <strong>this</strong> device (the one that
        already controls the wallet). This registers your other device’s key on
        the wallet so it can pay too. You only need to do this once.
      </p>

      <button
        type="button"
        onClick={() => void run()}
        disabled={state() === 'working'}
        style={{
          padding: '0.85rem 1.25rem',
          'font-size': '1rem',
          'border-radius': '0.65rem',
          border: 'none',
          background: state() === 'working' ? '#999' : '#111',
          color: '#fff',
          cursor: state() === 'working' ? 'default' : 'pointer',
        }}
      >
        {state() === 'working' ? 'Waiting for approval…' : 'Approve with this device'}
      </button>

      <Switch>
        <Match when={state() === 'done'}>
          <div
            style={{
              'margin-top': '1.5rem',
              padding: '1rem',
              background: '#ecfdf3',
              border: '1px solid #abefc6',
              'border-radius': '0.65rem',
            }}
          >
            <p style={{ margin: '0 0 0.5rem', color: '#067647', 'font-weight': 600 }}>
              Done — your other device is now a wallet signer.
            </p>
            <a
              href={`https://stellar.expert/explorer/public/tx/${txHash()}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#067647', 'font-size': '0.85rem', 'word-break': 'break-all' }}
            >
              View transaction: {txHash()}
            </a>
          </div>
        </Match>
        <Match when={state() === 'error'}>
          <p style={{ 'margin-top': '1.25rem', color: '#b42318' }}>{message()}</p>
        </Match>
      </Switch>
    </main>
  );
}
