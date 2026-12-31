import './Avatar.css';

// Generated avatar — Revolut pattern: your initial on a colour that is
// yours alone. Deterministic: the user's seed (user_id or name) hashes to
// one of a few calm tones, so the avatar is stable across
// sessions and devices with no image upload.

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const TONES = ['#6a65b4', '#4275db', '#6a8cad', '#3f8f86', '#9c7969', '#a2627f', '#5d7d67', '#40578c'];

export default function Avatar(props: {
  name?: string;
  seed?: string;
  size?: number;
}) {
  const size = () => props.size ?? 32;
  const letter = () => (props.name?.trim()[0] ?? 'H').toUpperCase();
  const tone = () => TONES[hashSeed(props.seed || props.name || 'hie') % TONES.length];

  return (
    <span
      class="avatar"
      style={{
        width: `${size()}px`,
        height: `${size()}px`,
        'font-size': `${Math.round(size() * 0.44)}px`,
        background: tone(),
      }}
    >
      {letter()}
    </span>
  );
}
