# Eunomia • HQ 1.0

Local web portal starter using the Eunomia Automation 1.0 visual language. The UI is intentionally source-pending until an approved district data path is configured. It does not connect to DOMO or publish data yet.

## Run the preview

From the `public/` folder, run:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8080>. Stop the preview with Control-C. In the local preview, report links auto-save to that browser. Cloudflare sync is used only after the protected Worker API and KV binding are configured.

## Connect your Cloudflare account

This project includes `wrangler.jsonc` for a Worker named `eunomia-hq` serving the `public/` folder and routing `/api/*` through `src/worker.js`. The source-link API fails closed until a Workers KV binding and Cloudflare Access settings are configured. See [SETUP.md](SETUP.md#cloudflare-source-link-storage) for the exact dashboard steps and values needed.

From Terminal, run these commands inside this project folder:

```sh
npx wrangler login
npx wrangler whoami
```

`whoami` should show your intended account. This does not deploy anything. The connected GitHub repository can deploy Worker changes automatically. Do not put credentials, exports, employee data, or customer details in this repository.

## What is built

- Mission Control, District Performance, Sales & MSF Live, People & Performance, Sales Intelligence, and Sources & Setup.
- Pending states in place of made-up metrics.
- Per-report source URL inventory and link-out buttons after a valid HTTP(S) URL is entered.
- Automatic per-link saving, local cache, and a fail-closed Cloudflare Worker API for protected KV sync once its namespace and Access policy are configured.
- A persistent, plain-language Launch checklist covering project separation, DOMO reports, first-snapshot validation, Cloudflare hosting/security, and final checks.
- White canvas, native Apple system fonts with Montserrat fallback, 140–160 ms compositor-friendly transitions, system Reduce Motion support, and a keyboard/touch-ready quick switcher with focus return.
- Scheduling and Mobile Expert Baseline sections omitted as requested.

Run the lightweight source-level design checks from this folder with `python3 tests/portal_smoke.py`. They check view wiring, local asset references, a sub-20 KB gzip payload for HTML/CSS/JS, reduced-motion hooks, menu accessibility hooks, and muted-text contrast. They are not a browser-rendered visual test; actual device/network load timing is not measured here.

## What is needed before it can show live results

Use [SETUP.md](SETUP.md) as the owner handoff. Entering a report URL does not grant access or ingest its data. The guide describes a DOMO reader and local snapshot pipeline, but those source files were not present in this workspace; this starter therefore does not pretend that live data is connected. Next implementation step is the approved read-only connector and verified first snapshot, using the tenant's exact report schema and scope.

Do not place credentials, cookies, employee exports, customer/order data, or production snapshots in this project. Source URLs remain browser-local until the protected Cloudflare KV setup in [SETUP.md](SETUP.md#cloudflare-source-link-storage) is complete. Keep real report data out until server-side authentication and an approved hosting audience are in place.
