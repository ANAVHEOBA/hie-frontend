// Each deploy replaces the hashed page files, so a tab opened before it
// can no longer load pages it hasn't visited yet. When that happens, load
// the new version and land on the page the user was going to.

const GUARD_KEY = 'hie-update-reload';
const CLICK_WINDOW_MS = 5000;
const LOOP_WINDOW_MS = 15000;

let updating = false;
let stale = false;
let lastClick: { at: number; href?: string } | undefined;

/** True while the app is reloading itself, which is not the user leaving. */
export const isUpdating = () => updating;

function loadNewVersion(href?: string): boolean {
  try {
    // A page that still fails right after a reload is a real fault.
    if (Date.now() - Number(sessionStorage.getItem(GUARD_KEY)) < LOOP_WINDOW_MS) return false;
    sessionStorage.setItem(GUARD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  updating = true;
  if (href && href !== window.location.href) window.location.assign(href);
  else window.location.reload();
  return true;
}

export function recoverFromDeploys() {
  if (typeof window === 'undefined') return;

  window.addEventListener(
    'click',
    (event) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      const plain =
        event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
      const href =
        link && plain && link.origin === window.location.origin && !link.target
          ? link.href
          : undefined;
      lastClick = { at: Date.now(), href };
      if (stale && href && loadNewVersion(href)) event.preventDefault();
    },
    true,
  );

  window.addEventListener('vite:preloadError', (event) => {
    // Links also preload on hover; reloading then could wipe a form.
    if (lastClick && Date.now() - lastClick.at < CLICK_WINDOW_MS) {
      if (loadNewVersion(lastClick.href)) event.preventDefault();
    } else {
      stale = true;
    }
  });
}
