import { createSignal } from 'solid-js';
import { useLocation } from '@solidjs/router';
import { PhIcon, type IconName } from './home/icons';
import './TabBar.css';
import { withBase } from '../lib/base';

// Bottom tab bar on mobile; on desktop the terminal's left rail —
// icon-only, sliding open to full labels via the toggle (ult pattern).
const TABS: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Home', icon: 'house' },
  { path: '/activity', label: 'Activity', icon: 'receipt' },
  { path: '/savings', label: 'Earn', icon: 'chart-line-up' },
  { path: '/me', label: 'Me', icon: 'user' },
];

/** The app's address for a page, without a slash at the end. */
const plain = (path: string) => path.replace(/\/+$/, '');

const RAIL_KEY = 'hie-rail-open';

export default function TabBar() {
  const location = useLocation();
  const [open, setOpen] = createSignal(
    typeof window !== 'undefined' && localStorage.getItem(RAIL_KEY) === '1',
  );

  const isHere = (path: string) => plain(location.pathname) === plain(withBase(path));
  // Phones: only under the main pages. While paying, the whole screen is the payment.
  const onTab = () => TABS.some((tab) => isHere(tab.path));

  const toggle = () => {
    const next = !open();
    setOpen(next);
    localStorage.setItem(RAIL_KEY, next ? '1' : '0');
  };

  return (
    <nav class={['tab-bar', { 'tab-bar--open': open(), 'tab-bar--away': !onTab() }]} aria-label="Main">
      <button
        class="tab-bar__toggle"
        type="button"
        onClick={toggle}
        aria-label={open() ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M9 5l7 7-7 7"
          />
        </svg>
      </button>
      {TABS.map((tab) => (
        <a
          class={[
            'tab-bar__item',
            { 'tab-bar__item--active': isHere(tab.path) },
          ]}
          href={withBase(tab.path)}
        >
          <PhIcon name={tab.icon} size={24} />
          <span class="tab-bar__label">{tab.label}</span>
        </a>
      ))}
    </nav>
  );
}
