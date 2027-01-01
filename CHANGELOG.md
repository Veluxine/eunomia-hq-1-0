# Eunomia • HQ 1.0 — work log

## 2027-01-01

- Added a keyboard quick switcher with filtering, arrow navigation, Escape-to-close and focus return.
- Kept view transitions at 150 ms, added responsive hover/press states and native system font fallback, and honored reduced-motion preferences.
- Enlarged the small-text hierarchy for legibility and added the active-navigation marker.
- Made checklist progress update in place so checkbox focus stays put; added an animated accessible progress bar.
- Guarded browser-local configuration reads/writes so unavailable storage does not break initial render.
- Documented the difference between Worker name and account-wide `workers.dev` subdomain.
- Rebuilt and checked the Cloudflare upload ZIP.

### Verification

- `node --check app.js`
- `python3 -m json.tool config.example.json`
- Python HTML parser read `index.html`
- `unzip -tq Eunomia-HQ-1.0-cloudflare-upload.zip`

No real DOMO data or live Cloudflare deployment is connected. Browser-rendered timing and visual acceptance still need a real browser session; the requested sub-200 ms total-load target has not been measured.
- Moved served files into `public/` and added a buildless Wrangler Static Assets configuration (`wrangler.jsonc`) so owner-authorized browser login can connect this source to Cloudflare without sharing an API token in chat.
- Updated the upload ZIP to keep only the public site files at the archive root.
- Removed an obsolete CSS layout-triggering animation in favor of the 150 ms Web Animations API transition, which skips when Reduce Motion is enabled.
- Improved muted-text contrast on white and light-blue surfaces, added cleaner icon backplates, and made the quick switcher announce selection state and keep the page from scrolling behind it.
- Updated the no-data footer wording so it remains accurate in a Cloudflare preview.
- Made the setup access table horizontally scroll within its card on narrow screens so the page itself stays within the viewport.
- Removed duplicate font-face declarations so the swap-enabled font rules are the single source for Montserrat loading.
- Refined quick-switcher screen-reader support with a single concise live announcement and an active-descendant pointer instead of announcing the whole menu on every keystroke.
- Added `tests/portal_smoke.py` to check source wiring, local assets, motion/accessibility hooks, payload size and light-surface muted-text contrast.
- Replaced mixed-font navigation glyphs with a consistent set of inline, lightweight vector icons.
- Split the sidebar into workspace and configure groups for a clearer hierarchy.
- The first page now renders directly without transition; only subsequent view changes animate, improving perceived first paint.
- Added Home/End keyboard navigation to the quick switcher.
- Reworked the empty district chart into a clear, non-fabricated empty state with a direct report-setup action.
- Put native system fonts first in the UI stack and removed the forced font preload; Montserrat stays as a fallback, so Apple devices avoid an unnecessary initial font request.
- Set the portal and browser chrome to white, kept the Eunomia cyan/ink palette, matched the native card radius, and changed the browser title to `Eunomia • HQ`.
- Made the quick switcher work on touch with an explicit close button, safe-area spacing, a landscape height cap, keyboard focus return, and 42 px desktop and 44 px mobile menu rows.
- Kept mobile source controls at 16 px to avoid Safari zoom and raised small source labels to accessible contrast.
- Scoped hover states to hover-capable devices and added a brief active-marker transition for workspace navigation.
- Replaced the sidebar E tile with a smoothed, transparent OSL logo asset and centered Eunomia wordmark beneath it.
- Fixed the compact rail wordmark clipping and added a smooth move into the expanded brand layout on hover/focus.
- Added a Sources & Setup action to open the saved DOMO tenant for manual sign-in in the user's browser.
- Added an experimental in-HQ DOMO report window for saved links, with a direct DOMO fallback when sign-in or framing is blocked.

### Source scope update

- Removed Leadership Table and Learning by Employee from the report inventory and portal views.
- Removed the now-empty Operations & Readiness navigation item.
- Updated the setup guide and example configuration to list the seven active report sources; chargeback reporting is paused.
- Removed the paused chargeback source from the portal; its stored URL is filtered out and cleared from Cloudflare KV on the next authenticated portal load.
- Updated the setup and overview copy to distinguish synced source URLs from actual imported report data.

### Source-link persistence

- Source links now auto-save as each URL is pasted or its field is left, and the UI shows whether a link is local or synced.
- Added a Cloudflare Worker API with Workers KV storage and Cloudflare Access JWT verification.
- Cloudflare sync remains fail-closed until the KV namespace ID, Access team domain, and application AUD tag are configured.
- Updated the owner setup guide with the exact Cloudflare steps and values required for cross-device sync.
