import type { ParentProps } from 'solid-js';
import { HydrationScript } from '@solidjs/web';

// Runs before anything else. When one of the page's own files doesn't arrive
// (a weak connection, or a new version went out meanwhile), nothing on the page
// can start, so load it once more by itself, then offer a button.
const OPEN_AGAIN = `(function () {
  var KEY = 'hie-open-again', touched = false, failed = false;
  addEventListener('click', function () { touched = true; }, true);
  function again() {
    if (touched || failed || performance.now() > 20000) return false;
    failed = true;
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY)) > 20000) {
        sessionStorage.setItem(KEY, String(Date.now()));
        location.reload();
        return true;
      }
    } catch (error) {}
    var show = function () {
      var box = document.createElement('div');
      box.setAttribute('role', 'alert');
      box.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-content:center;gap:20px;justify-items:center;padding:24px;background:#0b0b0c;color:#fff;font:500 17px/24px system-ui,sans-serif;text-align:center';
      box.textContent = 'Hie could not load. Check your connection.';
      var button = document.createElement('button');
      button.textContent = 'Try again';
      button.style.cssText = 'padding:14px 32px;border:0;border-radius:28px;background:#fff;color:#000;font:700 16px/20px system-ui,sans-serif';
      button.onclick = function () { location.reload(); };
      box.appendChild(button);
      document.body.appendChild(box);
    };
    if (document.body) show(); else addEventListener('DOMContentLoaded', show);
    return true;
  }
  addEventListener('error', function (event) {
    var file = event.target, rel = file && file.rel;
    if (file && (file.tagName === 'SCRIPT' || rel === 'stylesheet' || rel === 'modulepreload')) again();
  }, true);
  addEventListener('vite:preloadError', function (event) { if (again()) event.preventDefault(); });
})()`;

// Someone who uses Hie on this device goes to the app before the home page is
// drawn, so it never flashes by. The app asks them to log in if they need to.
const SKIP_HOME = import.meta.env.DEV
  ? ''
  : `try { if (location.pathname === '/' && localStorage.getItem('hie-me')) location.replace('/app/'); } catch (error) {}`;

// The document shell (the index.html replacement), picked up by the
// src/Document.* convention; it must render the full <html> and ships no
// client JS. <HydrationScript /> is stripped from the prerendered shell in
// client mode and activates under `ssr: true`. Delete this file to fall
// back to the plugin's built-in shell.
export default function Document(props: ParentProps) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <script innerHTML={SKIP_HOME} />
        <script innerHTML={OPEN_AGAIN} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="description"
          content="A dollar wallet for Nigeria on Stellar. Share it with family up to a limit, split money with one link, and withdraw to a Nigerian bank."
        />
        {/* What WhatsApp, X and others show for a shared link. */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Hie" />
        <meta property="og:title" content="Share your wallet, not your keys" />
        <meta
          property="og:description"
          content="A dollar wallet for Nigeria on Stellar. Let family take from it, up to a limit you set."
        />
        <meta property="og:image" content="https://usehie.xyz/share.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="A family on a sofa smiling at a phone. Mum: $50 a week, your wallet keeps the limit." />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <title>Hie</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
