import { Title } from '@solidjs/meta';
import AssetsSection from '../components/home/AssetsSection';
import { usdcAmount } from '../lib/balance';
import { EARN_PAGE, hasSavings, savedNow } from '../lib/earn';
import { withBase } from '../lib/base';
import './send/send.css';
import './stub.css';

export default function Assets() {
  const total = () => usdcAmount() + (hasSavings() ? savedNow() : 0);

  return (
    <main class="send">
      <Title>Your money · Hie</Title>
      <header class="send__head">
        <a class="send__back" href={withBase('/')} aria-label="Back">
          ‹
        </a>
        <h1 class="send__title">Your money</h1>
      </header>
      <p class="assets__total">{total().toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</p>
      <p class="assets__total-label">Everything you have in Hie</p>
      <AssetsSection />
      <div class="assets__moves">
        <a href={withBase('/send')}>Send</a>
        <a href={withBase(EARN_PAGE)}>{hasSavings() ? 'See Earn' : 'Earn on it'}</a>
      </div>
    </main>
  );
}
