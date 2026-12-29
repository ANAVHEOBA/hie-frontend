import { PhIcon } from './icons';
import './ActivitySection.css';
import { withBase } from '../../lib/base';

// Recent activity — fills the lower home screen the way real wallets do
// (Spenda/Cash App/Revolut). Empty state until the pay endpoints land;
// the list then shows the latest few with "See all" → the Activity tab.

export default function ActivitySection() {
  return (
    <section class="activity" aria-label="Recent activity">
      <div class="activity__head">
        <h2 class="activity__title">Transactions</h2>
        <a class="activity__all" href={withBase('/activity')}>
          See all
        </a>
      </div>
      <div class="activity__card">
        <div class="activity__empty">
          <span class="activity__empty-icon">
            <PhIcon name="receipt" size={26} />
          </span>
          <p class="activity__empty-text">No activity yet</p>
          <p class="activity__empty-hint">
            Send your first payment and it will show up here.
          </p>
        </div>
      </div>
    </section>
  );
}
