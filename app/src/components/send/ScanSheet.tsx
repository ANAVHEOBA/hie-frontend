import { Show, createEffect, createSignal } from 'solid-js';
import { renderSVG } from 'uqr';
import Sheet from '../Sheet';
import { me } from '../../lib/me';
import { readAddress } from '../../lib/crypto';
import { readTag } from '../../lib/transfers';
import { withBase } from '../../lib/base';

// The QR button beside OPay's recipient box: point the camera at a friend's
// code, or show them yours. A code is a link to this page with the tag filled
// in, so a phone's own camera app can open it too.

/** Looks for a QR code in the frame. Safari has no built-in reader. */
async function makeReader(): Promise<(video: HTMLVideoElement) => string | undefined> {
  const { default: jsQR } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  return (video) => {
    if (!video.videoWidth) return undefined;
    // Small enough to read many times a second on an old phone.
    const scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data;
  };
}

export default function ScanSheet(props: {
  open: boolean;
  onClose: () => void;
  /** What the code held: a Hie tag, or the whole code when `wallet` is set. */
  onRead: (found: string) => void;
  /** Look for a wallet address instead of a Hie code. */
  wallet?: boolean;
  /** Open on my own code instead of the camera. */
  mine?: boolean;
}) {
  const [tab, setTab] = createSignal<'scan' | 'mine'>(() => (props.mine ? 'mine' : 'scan'));
  const [problem, setProblem] = createSignal('');
  const [video, setVideo] = createSignal<HTMLVideoElement | undefined>(undefined);

  createEffect(
    () => (props.open && tab() === 'scan' ? video() : undefined),
    (element) => {
      if (!element) return;
      let stopped = false;
      let stream: MediaStream | undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      setProblem('');
      void (async () => {
        try {
          const camera = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
          });
          stream = camera;
          if (stopped) {
            camera.getTracks().forEach((track) => track.stop());
            return;
          }
          element.srcObject = camera;
          await element.play();
          const read = await makeReader();
          const look = () => {
            if (stopped) return;
            const text = read(element);
            const found = text && (props.wallet ? readAddress(text) && text : readTag(text));
            if (found) {
              props.onRead(found);
              return;
            }
            if (text) setProblem("That isn't a Hie code.");
            timer = setTimeout(look, 150);
          };
          look();
        } catch {
          if (!stopped) setProblem('Allow camera access to scan a code, or type it instead.');
        }
      })();
      return () => {
        stopped = true;
        clearTimeout(timer);
        stream?.getTracks().forEach((track) => track.stop());
      };
    },
  );

  const myCode = () => {
    const tag = me()?.username;
    if (!tag) return undefined;
    const link = `${window.location.origin}${withBase('/send/tag')}?to=${encodeURIComponent(tag)}`;
    return { tag, svg: renderSVG(link, { ecc: 'M', border: 2 }) };
  };

  return (
    <Sheet open={props.open} onClose={() => props.onClose()}>
      <div class="tg__scan">
        <Show when={!props.wallet}>
          <div class="tg__scan-tabs">
            <button
              class={{ 'tg__scan-tab': true, 'tg__scan-tab--on': tab() === 'scan' }}
              type="button"
              onClick={() => setTab('scan')}
            >
              Scan
            </button>
            <button
              class={{ 'tg__scan-tab': true, 'tg__scan-tab--on': tab() === 'mine' }}
              type="button"
              onClick={() => setTab('mine')}
            >
              My code
            </button>
          </div>
        </Show>
        <Show
          when={tab() === 'scan'}
          fallback={
            <Show
              when={myCode()}
              fallback={<p class="tg__scan-text">You don't have a Hie tag yet.</p>}
            >
              {(code) => (
                <>
                  <div class="tg__code" innerHTML={code().svg} />
                  <p class="tg__scan-name">@{code().tag}</p>
                  <p class="tg__scan-text">Let a friend scan this to pay you.</p>
                </>
              )}
            </Show>
          }
        >
          <div class="tg__camera">
            <video ref={setVideo} muted playsinline />
          </div>
          <p class="tg__scan-text" role="status">
            {problem() ||
              (props.wallet
                ? "Point the camera at the wallet's QR code."
                : "Point the camera at a friend's Hie code.")}
          </p>
        </Show>
      </div>
    </Sheet>
  );
}
