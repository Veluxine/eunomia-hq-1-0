# Eunomia • HQ 1.0

Web portal using the Eunomia Automation 1.0 visual language. It accepts a Results by Employee Combined CSV for a district-filtered snapshot. It does not download CSVs from DOMO or refresh automatically.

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
- CSV import in Sources & Setup. The Worker filters by exact Home District, stores only aggregate totals and team summaries in protected KV, and discards the CSV and employee names. Mission Control and People & Performance show the imported snapshot with its scope and freshness labels.
- Google Apps Script bridge in `google-gmail-bridge/` for hourly Gmail checks of DOMO employee CSVs. It requests Gmail read-only access, then sends only matching attachments through a secret-protected Worker endpoint. See the Gmail setup section in [SETUP.md](SETUP.md).

Run `python3 tests/portal_smoke.py` and `node tests/employee_csv.mjs` to check the design wiring and CSV filtering. These do not measure actual device/network load time.

## What is needed before it can show live results

Use [SETUP.md](SETUP.md) as the owner handoff. Entering a report URL does not grant access or ingest its data. In Sources & Setup, a signed-in user can choose a CSV, exact Home District, and report period to import a snapshot. The CSV has no date or Active status column: the period is user supplied, and report rows must not be called active employees. The remaining report views need their own verified schemas and scopes. Automatic refresh requires DOMO or another approved source to deliver new data to HQ.

Do not place credentials, cookies, employee exports, customer/order data, or production snapshots in this project. Source URLs and imported aggregates use the protected Cloudflare KV setup. The raw CSV is processed during upload and is not retained by HQ.
