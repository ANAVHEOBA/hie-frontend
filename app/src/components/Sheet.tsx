import { createSignal, Show, type JSX } from 'solid-js';
import { Portal } from '@solidjs/web';
import './Sheet.css';

// Reusable bottom sheet — the app's overlay grammar (Revolut): portaled
// over everything, scrim backdrop, drag down or tap outside to dismiss.
// Core overlay styles ship with the component (Sheet.css); content
// helpers (.sheet__row etc.) stay in home/actions.css.

export default function Sheet(props: {
  open: boolean;
  onClose: () => void;
  children: JSX.Element;
}) {
  const [dragY, setDragY] = createSignal(0);
  const [dragging, setDragging] = createSignal(false);

  function close() {
    setDragY(0);
    props.onClose();
  }

  function startDrag(event: PointerEvent) {
    const start = event.clientY;
    const move = (e: PointerEvent) => {
      setDragY(Math.max(0, e.clientY - start));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setDragging(false);
      if (dragY() > 90) close();
      else setDragY(0);
    };
    setDragging(true);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  return (
    <Show when={props.open}>
      <Portal>
        <div class="sheet" onClick={close}>
          <div
            class="sheet__panel"
            style={{
              transform: `translateY(${dragY()}px)`,
              transition: dragging() ? 'none' : undefined,
            }}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={startDrag}
          >
            <div class="sheet__grip" />
            {props.children}
          </div>
        </div>
      </Portal>
    </Show>
  );
}
