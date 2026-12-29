import { Title } from '@solidjs/meta';
import { PhIcon } from '../components/home/icons';
import './stub.css';

export default function Activity() {
  return (
    <main class="stub">
      <Title>Activity · Hie</Title>
      <h1 class="stub__title">Activity</h1>
      <div class="stub__empty">
        <span class="stub__icon">
          <PhIcon name="receipt" size={28} />
        </span>
        <p class="stub__text">No transactions yet</p>
        <p class="stub__hint">Your full payment history will live here.</p>
      </div>
    </main>
  );
}
