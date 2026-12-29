import { Title } from '@solidjs/meta';
import AssetsSection from '../components/home/AssetsSection';
import './stub.css';

// Full asset list — all supported chains; the home widget shows the
// first three and links here.
export default function Assets() {
  return (
    <main class="stub">
      <Title>Assets · Hie</Title>
      <h1 class="stub__title">Assets</h1>
      <AssetsSection />
    </main>
  );
}
