import { Repeat } from 'solid-js';
import { withBase } from '../../lib/base';

// A coin with real thickness: flat discs stacked in 3D, so it needs no video
// and stays sharp on every screen.

const LAYERS = 16;

export default function Coin(props: { face: 'usdc' | 'naira' }) {
  return (
    <div class={`coin coin--${props.face}`} aria-hidden="true">
      <div class="coin__spin">
        <Repeat count={LAYERS}>
          {(i) => <span class="coin__edge" style={{ transform: `translateZ(${i * 2 - LAYERS}px)` }} />}
        </Repeat>
        <span class="coin__face coin__face--back" />
        <span class="coin__face">
          {props.face === 'usdc' ? (
            <img src={withBase('/icons/usdc.svg')} alt="" />
          ) : (
            <svg viewBox="0 0 100 100">
              <path d="M32 78V22L68 78V22M20 42H80M20 58H80" />
            </svg>
          )}
          <span class="coin__shine" />
        </span>
      </div>
    </div>
  );
}
