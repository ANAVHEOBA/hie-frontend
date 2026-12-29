import { Title } from '@solidjs/meta';
import { PhIcon } from '../components/home/icons';
import './stub.css';

export default function LiveMap() {
  return (
    <main class="stub">
      <Title>Live Map · Hie</Title>
      <h1 class="stub__title">Live Map</h1>
      <div class="stub__empty">
        <span class="stub__icon">
          <PhIcon name="map-pin" size={28} />
        </span>
        <p class="stub__text">Claims land here, live</p>
        <p class="stub__hint">
          Watch payments get claimed across Stellar, Base and Solana in real
          time.
        </p>
      </div>
    </main>
  );
}
