# XPlace hero-calc — extracted reference

Source: `x.place/nigeria/?ref=blog.colosseum.com` (cached scrape in `~/x.place`).
This is reference/inspiration only — nothing here ships as-is. Use it to copy
layout, spacing, and interaction patterns while rebuilding the markup/logic
for the claim-card in this app (SolidJS, no WordPress).

## Files

| File | What it is | Use it for |
|---|---|---|
| `hero-section.raw.html` | Full `<section class="global-hero">` markup, verbatim, including the inline icon sprite | Structure/class-name reference only. Full of WordPress Interactivity API attributes (`data-wp-*`) — ignore those, they don't run outside WP. |
| `critical.raw.css` | The entire inlined critical-CSS block from the page (`<style id="ctsp-global-critical-inline-css">`) — unfiltered, includes unrelated sections (FAQ, reviews, footer, etc.) | Fallback if `hero-calc.filtered.css` is missing a rule |
| `hero-calc.filtered.css` | **Start here.** Same CSS, programmatically filtered down to only rules touching `.global-hero`, `.hero-calc`, `.hero-currencies`, `.global-cta`, `.ctsp-cta` — including their responsive `@media` blocks | The real design reference: colors, spacing, breakpoints, font sizes |
| `hero-calc.vars.css` | The `--global-hero-*` / custom-property definitions referenced by the filtered CSS, pulled from wherever they're set sitewide | Fill in CSS custom properties the filtered file depends on but doesn't define itself |
| `hero-calculator.bundle.js` | XPlace's compiled hero-calc behavior (WordPress Interactivity API — imports `@wordpress/interactivity`, not portable) | **Don't copy this code.** Read it for the *logic shape* only — confirmed patterns inside: debounced input → `fetch()` to a quote endpoint (`inbound-quote`) → `AbortController` to cancel stale in-flight requests → `Intl.NumberFormat` for money formatting. Reimplement that same shape against your own quote source (bridge/chain quote instead of FX quote). |
| `images/hero-photo.png` | The hero background photo | Placeholder only — swap for your own art direction |
| `fonts/Geist-*.woff2` | XPlace's type family (Geist) | They're already using Geist; reuse directly if you like the look, or swap for your own |
| `icons/sprite.svg` | The `<symbol>` sprite covering the icons actually used in this section: rate-swap icon, Apple/Play badges, 3 star-rating variants, slider prev/next arrows | Inline this once per page and reference symbols with `<use href="#id">`, same pattern as the source |

## Component → your claim-card, mapping

XPlace's `.hero-calc` is bidirectional ("They send" input + "You receive" output).
Your claim-card is one-directional — the sent amount is fixed, only the
receive side is interactive. When adapting the CSS/markup:

- `.hero-calc__send` (editable amount input) → make this **read-only** (`<strong>`/`<span>`, not `<input>`)
- `.hero-calc__currency` flag `<img>` + `<select>` (sender side) → drop; sender side is fixed
- `.hero-calc__currency` flag `<img>` + `<select>` (receiver side) → keep, but swap flag icons for chain logos (Stellar/Base/Solana) and currency codes for chain+token
- `.hero-calc__rate-pill` → repurpose for bridge rate / "via Axelar" label
- `.hero-calc__fee-summary` (3-column fee row) → keep as-is, relabel to deposit/network/bridge fee + ETA
- `.hero-currencies` (bottom horizontal chip scroller, currently `hidden` on this page) → this is your **chain quick-select chips** — good reuse candidate, it's a working carousel pattern with prev/next arrows already in the CSS/JS
- `.global-hero__ratings` (App Store / Google Play stars) → drop, not relevant to a claim link

Still missing entirely from XPlace (because they don't need it — build fresh):
passkey/WebAuthn gate before the claim button unlocks, and tx status states
(quoting → ready → claiming → claimed/error).
