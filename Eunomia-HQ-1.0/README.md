# Eunomia • HQ 1.0

Local web portal starter using the Eunomia Automation 1.0 visual language. The UI is intentionally source-pending until an approved district data path is configured. It does not connect to DOMO or publish data yet.

## Run the preview

From the `public/` folder, run:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8080>. Stop the preview with Control-C. Source URLs entered in **Sources & Setup** are saved in that browser's local storage only.

## Connect your Cloudflare account

This project includes `wrangler.jsonc` for a Worker named `eunomia-hq` serving the `public/` folder as static assets. From Terminal, run these commands inside this project folder:

```sh
npx wrangler login
npx wrangler whoami
```

Complete Cloudflare's sign-in in the browser window Wrangler opens. `whoami` should show your intended account. This does not deploy anything. After that, tell me Wrangler is connected; I can keep editing this project and run a deploy when you ask. A deploy runs `npx wrangler deploy` and publishes the current static preview. Keep real data out until server-side access protection and the approved data connector are implemented.

## What is built

- Mission Control, District Performance, Sales & MSF Live, People & Performance, Sales Intelligence, Operations & Readiness, and Sources & Setup.
- Pending states in place of made-up metrics.
- Per-report source URL inventory and link-out buttons after a valid HTTP(S) URL is entered.
- A persistent, plain-language Launch checklist covering project separation, DOMO reports, first-snapshot validation, Cloudflare hosting/security, and final checks.
- White canvas, native Apple system fonts with Montserrat fallback, 140–160 ms compositor-friendly transitions, system Reduce Motion support, and a keyboard/touch-ready quick switcher with focus return.
- Scheduling and Mobile Expert Baseline sections omitted as requested.

Run the lightweight source-level design checks from this folder with `python3 tests/portal_smoke.py`. They check view wiring, local asset references, a sub-20 KB gzip payload for HTML/CSS/JS, reduced-motion hooks, menu accessibility hooks, and muted-text contrast. They are not a browser-rendered visual test; actual device/network load timing is not measured here.

## What is needed before it can show live results

Use [SETUP.md](SETUP.md) as the owner handoff. Entering a report URL does not grant access or ingest its data. The guide describes a DOMO reader and local snapshot pipeline, but those source files were not present in this workspace; this starter therefore does not pretend that live data is connected. Next implementation step is the approved read-only connector and verified first snapshot, using the tenant's exact report schema and scope.

Do not place credentials, cookies, employee exports, customer/order data, or production snapshots in this project. Keep it localhost-only until server-side authentication and an approved hosting audience are in place.
