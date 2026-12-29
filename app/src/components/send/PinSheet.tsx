import Sheet from '../Sheet';
import PinPad from './PinPad';

// The PIN pad in a bottom sheet — the cashier's "Use Payment PIN" surface.

export default function PinSheet(props: {
  open: boolean;
  mode: 'setup' | 'enter';
  busy?: boolean;
  error?: string;
  onClose: () => void;
  onPin: (pin: string) => void;
}) {
  return (
    <Sheet open={props.open} onClose={() => props.onClose()}>
      <PinPad
        mode={props.mode}
        busy={props.busy}
        error={props.error}
        onPin={(pin) => props.onPin(pin)}
      />
    </Sheet>
  );
}
