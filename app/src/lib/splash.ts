// The opening animation. It is plain code inside the page itself, because it
// has to be on screen before any of the app's files have arrived. It plays
// once per visit, hides the loading behind it, and a tap skips it.

const ID = 'hie-splash';

export const SPLASH = `(function () {
  var KEY = 'hie-opened', still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { if (still || sessionStorage.getItem(KEY) || /\\/join\\//.test(location.pathname)) return; } catch (error) { return; }
  var box = document.createElement('div');
  box.id = '${ID}';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<style>#${ID}{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:radial-gradient(circle at 50% 42%,#0d4a3a,#04120e 62%,#000)}#${ID} svg{width:min(62vw,300px);overflow:visible;fill:none;stroke:#fff;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}#${ID} path{stroke-dasharray:100;animation:hs-draw .55s cubic-bezier(.6,0,.2,1) backwards}#${ID} .a{stroke-opacity:.38}#${ID} .m{animation:hs-mark .7s cubic-bezier(.3,1.5,.5,1) backwards;transform-origin:20px 20px}@keyframes hs-draw{from{stroke-dashoffset:100;opacity:0}1%{opacity:1}}@keyframes hs-mark{from{transform:translateX(-34px) scale(.4)}}</style>'
    + '<svg viewBox="0 0 104 40"><g class="m"><path class="a" pathLength="100" d="M6 9L17 20L6 31"/><path pathLength="100" style="animation-delay:.1s" d="M13 9L24 20L13 31"/></g>'
    + '<path pathLength="100" style="animation-delay:.38s" d="M44 8V32"/><path pathLength="100" style="animation-delay:.5s" d="M44 20H60"/><path pathLength="100" style="animation-delay:.56s" d="M60 8V32"/>'
    + '<path pathLength="100" style="animation-delay:.68s" d="M71 18V32"/><path pathLength="100" style="animation-delay:.78s" d="M71 9.5V9.6"/>'
    + '<path pathLength="100" style="animation-delay:.8s" d="M82 24.5H97A7.6 7.6 0 1 0 94 30.6"/></svg>';
  document.documentElement.appendChild(box);
  var began = performance.now(), leaving = false;
  function leave() {
    if (leaving) return;
    leaving = true;
    try { sessionStorage.setItem(KEY, '1'); } catch (error) {}
    var gone = function () { box.remove(); dispatchEvent(new Event('${ID}-gone')); };
    if (!box.animate) return gone();
    box.lastChild.animate([{ transform: 'none' }, { transform: 'scale(.92)', offset: .25 }, { transform: 'scale(7)' }], { duration: 460, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' });
    box.animate([{ opacity: 1 }, { opacity: 1, offset: .45 }, { opacity: 0 }], { duration: 460, fill: 'forwards' });
    setTimeout(gone, 460);
  }
  box.addEventListener('click', leave);
  (function wait() {
    var shown = performance.now() - began;
    if (shown > 4000 || (shown > 1450 && document.querySelector('.gate, .home > *, .ob'))) return leave();
    setTimeout(wait, 60);
  })();
})()`;

/** Resolves once the opening is off the screen; at once if it never played. */
export function splashGone(): Promise<void> {
  return new Promise((resolve) => {
    if (!document.getElementById(ID)) resolve();
    else window.addEventListener(`${ID}-gone`, () => resolve(), { once: true });
  });
}
