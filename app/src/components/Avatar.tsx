import './Avatar.css';

// Generated avatar — Revolut pattern: your initial on a gradient that is
// yours alone. Deterministic: the user's seed (user_id or name) hashes to
// a hue, the gradient is built from it, so the avatar is stable across
// sessions and devices with no image upload.

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export default function Avatar(props: {
  name?: string;
  seed?: string;
  size?: number;
}) {
  const size = () => props.size ?? 32;
  const letter = () => (props.name?.trim()[0] ?? 'H').toUpperCase();
  const hue = () => hashSeed(props.seed || props.name || 'hie') % 360;

  return (
    <span
      class="avatar"
      style={{
        width: `${size()}px`,
        height: `${size()}px`,
        'font-size': `${Math.round(size() * 0.44)}px`,
        background: `linear-gradient(135deg,
          hsl(${hue()} 62% 52%),
          hsl(${(hue() + 44) % 360} 66% 38%))`,
      }}
    >
      {letter()}
    </span>
  );
}
