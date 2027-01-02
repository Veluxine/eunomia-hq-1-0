# Eunomia • HQ 1.0 — access and source handoff

## Links to provide

For each active report below, provide its **full URL from the new district's DOMO tenant** (page/card/report link), and confirm the tenant login already has permission to view and export it. Links sync through the configured Cloudflare Worker/KV and Access application. Chargeback is paused for now. Do not send passwords, cookies, API tokens, or customer/order-level data.

| # | Exact source report | What the portal needs | Destination |
|---:|---|---|---|
| 1 | Sales Dashboard → Results by Employee Combined | Yesterday, WTD through yesterday, closed-day MTD, comparable prior month, verified active roster; Home District + Active filters | People & Performance |
| 2 | Store / Postpaid by Store | District; Today, MTD, then Today again; all in-scope store rows and refresh time | Sales & MSF Live |
| 3 | Sales Dashboard → Sales by Hour drilldown | District/date range; all time intervals; native hour labels, signed net sales and line type | Sales Intelligence |
| 4 | DM Team Performance → Health Scorecard | Native district/team performance and operations cards with actual labels/colors | District Performance |
| 5 | TL Team Performance app → Hourly Sales Dashboard | Today, District 103, all 18 in-scope stores | Sales & MSF Live |
| 6 | Hourly dashboard → Postpaid by Employee | Today, district, active roster identity coverage | People & Performance |
| 7 | Hourly dashboard → Prepaid Activations by Employee | Today, district, active roster identity coverage | People & Performance |

### In addition to report URLs

- The exact DOMO tenant base URL and confirmation that the authorized browser account can open/export all listed sources.
- District ID and display label; team IDs/current assignments; store IDs and team mapping; timezone.
- Intended portal audience and roles, approved hosting/domain, private repository and server-side authentication requirements.
- For goals views: current-period official district/team/role goals. For any MSF tier display: the verified tier schedule and precise MSF definitions. Leave these views pending if unavailable.
- A verified first snapshot/export for source reconciliation, plus the active roster to map employee IDs to home district/team/store. Use the approved private transfer path.

The separate reference site shared for design discussion is `https://momentum-1602.mraaronleemoore.workers.dev/?view=baseline`. Its page could not be read in this environment. It is not configured as a data source; the Baseline view was excluded per request.

## Relationship to Eunomia Automation

Eunomia • HQ 1.0 is currently a separate web project from the Eunomia Automation Mac/iPad app. It does not read the native app's local roster, state file, browser session, or exports. A connection between them would need a separately designed and approved sync path; none is present in this starter.

## Cloudflare choice from the screenshot

On the Cloudflare screen shown, choose **Create app** when the project is ready to deploy. **Add a domain** only connects a custom web address to an existing deployment, so it comes later and is optional. Cloudflare currently recommends Workers with Static Assets for new static sites; this portal will also need Worker-side authentication and protected data/API routes before it can serve real district data. Follow the in-app Launch checklist and choose a Worker + Static Assets project when Cloudflare asks for a project type. Keep real data out until anonymous direct requests to every page/data/API route are denied.

## Cloudflare source-link storage

The Worker API is configured with the source-links KV namespace and the Eunomia Zero Trust team domain/AUD. Source URLs sync across devices that sign in through the same Access application. A saved report URL still does not grant DOMO access or import its data. This Worker verifies the Access JWT signature, issuer, audience, and expiration before reading or writing the KV value.

### Connect this project to your Cloudflare account through Wrangler

The project contains `wrangler.jsonc`, naming a Worker `eunomia-hq`, serving `public/`, and routing `/api/*` to `src/worker.js`. To authorize a local deploy from Terminal without sending an API token in chat:

1. Open Terminal and change to this project folder.
2. Run `npx wrangler login` and complete Cloudflare's browser sign-in yourself.
3. Run `npx wrangler whoami` and check that it names the intended account.
4. Tell me Wrangler is connected. I can then continue changing these source files and deploy when you request it.

The GitHub connection can deploy commits automatically. The CSV importer can display a District 103 snapshot after an authorized user uploads it. Automatic DOMO delivery and the other source reports still need to be connected.

### Pick or change the `workers.dev` address

A Worker URL has two name parts: `https://<worker-name>.<account-subdomain>.workers.dev`.

- To change just Eunomia's first part, rename that Worker in its Cloudflare dashboard settings (Settings → General / Rename Worker, depending on the current dashboard layout). Its `workers.dev` URL changes with the Worker name.
- To change the account part shared by all Workers, go to **Workers & Pages** and select **Change** beside **Your subdomain**. This changes the `workers.dev` address of every Worker in that Cloudflare account; existing old-subdomain links stop routing. Do this only if you want to rename the entire account-wide namespace.
- To use a branded address like `hq.example.com`, attach a custom domain to the Worker later. That is separate from either `workers.dev` name.

For the portal, use Worker name `eunomia-hq` and choose the account subdomain deliberately. Don't change an existing account subdomain just to make this one Worker prettier unless you're okay with updating all Worker links in that account.

Cloudflare references:

- [Workers best practices](https://developers.cloudflare.com/workers/best-practices/)
- [Workers Static Assets: get started](https://developers.cloudflare.com/workers/static-assets/get-started/)
- [Create a Worker from the dashboard](https://developers.cloudflare.com/workers/get-started/dashboard/)

Do not create a public production deployment from the current starter as if it were the finished portal. The Launch checklist distinguishes source links, data ingestion, authentication, storage and deployment; each is a separate task.

## Import the first employee CSV

1. Open **Sources & Setup → Import a DOMO CSV** in the deployed HQ Worker.
2. Enter **Home District 103** and the period shown in DOMO, then choose a **Results by Employee Combined** CSV.
3. Select **Import district report**. HQ reads the company-wide file, filters to District 103, and stores the filtered employee rows and their summary in the protected KV namespace. The raw uploaded CSV is not stored.
4. Check **Mission Control** and **People & Performance**. The import is a snapshot. This report has no date or Active status column, so HQ cannot independently verify the selected period or active roster.

This path is user initiated. The embedded DOMO window and Safari download do not give HQ permission to read the CSV automatically. An hourly feed needs an approved upstream delivery mechanism. The employee summary API is protected by Cloudflare Access; the Gmail bridge endpoint separately requires the private bridge token.

### Connect Gmail for automatic employee CSV imports

This uses Google Apps Script to check Gmail hourly. No email domain is needed. The script uses Gmail read-only access and sends only a matching `Results by Employee Combined.csv` to HQ. The Worker filters to District 103 and stores the filtered employee rows plus summaries in protected KV; it does not store the original CSV attachment. It does not modify or delete messages. Other reports still need their own verified CSV schemas.

1. In Cloudflare, open **Workers & Pages → eunomia-hq → Settings → Variables and Secrets**. Add secret `GMAIL_BRIDGE_TOKEN` with a long random value generated privately. Do not put it in Git or send it in chat.
2. In **Zero Trust → Access → Applications**, add a path-specific application for `https://eunomia-hq.tdulney912.workers.dev/api/gmail-ingest`. Add a **Bypass** policy for this exact path. The Worker still requires the `GMAIL_BRIDGE_TOKEN` bearer value. Keep the rest of HQ behind its current Access app.
3. Go to <https://script.google.com> and create a project named **Eunomia HQ Gmail Bridge**.
4. Open **Project Settings**, turn on **Show appsscript.json manifest file**. Replace its contents with `google-gmail-bridge/appsscript.json`. Add the **Gmail API** under **Services**.
5. Replace `Code.gs` with `google-gmail-bridge/Code.gs`.
6. Under **Project Settings → Script Properties**, add:
   - `HQ_INGEST_URL` = `https://eunomia-hq.tdulney912.workers.dev/api/gmail-ingest`
   - `HQ_BRIDGE_TOKEN` = the same private token from Cloudflare
   - `DOMO_FROM` = the exact sender address shown on a DOMO report email
7. Select `syncDomoReports` and click **Run** once to authorize Gmail read-only access and test a matching email. Then run `installQuarterHourTrigger` once to check for both period reports every 15 minutes.
8. The employee Domo schedules are **Results by Employee Combined**, **Yesterday** and **Month to Date**, both set for 8:00 AM daily with spreadsheet attachments. Both are filtered to District 103 and `StoreStatusMonthly contains OPEN`; the MTD card email confirms `District contains 103` and the Month to Date period. The Yesterday CSV is imported into protected HQ KV. The MTD CSV was manually sent and confirmed in Gmail; it will appear in HQ after the next successful 15-minute Apps Script sync. People & Performance has separate Yesterday and Month to Date tabs. Employee rows with both zero hours and zero transactions are omitted. The bridge stores District 103 employee IDs, names, team/store, job title, tenure, category and parsed report metrics. It does not store the original CSV attachment. The bridge currently parses only Results by Employee Combined; other report feeds need their own schemas and ingestion paths.

The MTD employee board and PNG export use the selected report fields: Employee, Tenure, Status, Hours, Postpaid, BYOD, Prepaid, Pre WARP, Accessory Sales, Port %, Upgrade %, AutoPay %, Transactions, MPT, HPA, APS and Postpaid Trend. Yesterday omits AutoPay and the trend. Postpaid Trend follows Eunomia Automation `!trendcalc`: employee MTD Postpaid divided by completed calendar days, multiplied by days in the month, rounded to a whole activation. Trend is blank until one full calendar day has completed. Accessory Sales render as dollars and MPT rounds to a whole number.

Sources & Setup now has a Full Time / Part Time goals grid for hours, sales counts, rates, productivity metrics and Postpaid Trend. Saved targets live in the Cloudflare KV binding and are shared across authorized HQ devices.

Google time-driven triggers can run slightly later than the exact hour. The script tracks message IDs to avoid re-importing the same email. [Apps Script Gmail access](https://developers.google.com/apps-script/reference/gmail/gmail-app.html) · [Hourly triggers](https://developers.google.com/apps-script/reference/script/clock-trigger-builder.html)

The hourly store-postpaid totals source is **TL Team Performance → Hourly Sales Dashboard → Postpaid by Store | Today**, card `275089167` on `WMUS_Annual_Event_SalesbyStore_PRD`. Thirteen daily Domo schedules are set at :15 from 9:15 AM through 9:15 PM, with spreadsheet attachments, weekends included, and Taylor Dulney as recipient. Their schedule filter is **Region = R1**. R1 applies only to this store-postpaid totals feed. It does not change District 103 employee reports or other HQ views. Keep district and store columns so Automation can answer regional close-flip requests. The Gmail bridge currently accepts only Results by Employee Combined; HQ will not import hourly store totals until the bridge is extended with the exact CSV columns and parser. Do not apply R1 to the separate Sales by Hour drilldown.

### Verified District 103 hourly scope

**Source correction (January 2, 2027):** Earlier investigation had focused on the separate **Sales by Hour** chart, card `154946326` on `WM_Actual_Postgres_Hourly`. That is not the hourly Postpaid by Store source. The owner identified **Postpaid by Store | Today**, card `275089167` on `WMUS_Annual_Event_SalesbyStore_PRD`, as the card used for hourly sends from the Hourly Sales Dashboard. Apply **Region = R1** to this Postpaid by Store totals export only, not to the separate Sales by Hour chart or employee reports. District 103 remains the employee and district dashboard scope. Keep district/store columns for regional requests. Domo's scheduled-report list confirms 13 daily schedules from 9:15 AM to 9:15 PM, including weekends. The Gmail importer does not yet parse this store report, and an actual attached delivery has not been validated. Do not use the old Sales by Hour schedules as this feed.

The TL Team Performance app is app `1152179087`, page `1419693143`. Its separate **Sales by Hour** chart is `154946326` and reads the `WM_Actual_Postgres_Hourly` dataset. That dataset has a `storenumber` field but no district field, so the chart's own schedule must preserve the app's District 103 store selection (or explicitly select the same stores on the card) if that separate chart is used for Sales Intelligence:

`1623 Wilkes Barre`, `1884 Dickson City`, `1959 Middletown`, `2024 Tunkhannock`, `2064 Milford`, `2104 Newburgh`, `2286 Centereach`, `2365 Mount Pocono`, `2368 East Stroudsburg`, `2480 Honesdale`, `2543 Pittston`, `2547 Monticello`, `2604 Newton`, `2637 Monroe`, `4276 Taylor`, `4570 Napanoch`, `5202 Commack`, `5295 Farmingdale`.

The app's District 103 filter returned these 18 stores, and the saved Domo filter view is **HQ D103 All Stores**. This view is saved at the app level; it does not by itself prove that a standalone card schedule will inherit the same store filter. At 2:06 AM ET on January 2, 2027, the standalone Sales by Hour card's Today filter had no store values available and showed no rows; do not treat that overnight empty range as a verified zero. Testing `datestamp` for January 1–2 also remained at “Filtering…” with zero rows at 2:21 AM ET. At 4:07 AM ET, opening the app card directly still showed Today with total activations 0 and an empty `storenumber` filter; switching the same card to All Time also showed 0. The date/value controls therefore do not verify the 18-store scope or a usable hourly export. Thirteen R1 schedules are configured on the separate Postpaid by Store card described above. Domo's prior 11 hourly schedules pointed at card `597943500` on `US_WM_Actual_Timezones`; those were the wrong source and are disabled, not deleted. Do not confuse those Sales by Hour schedules with the R1 Postpaid by Store totals schedules.

### Prepaid employee feed status

The TL Team Performance **Prepaid Activations by Employee** card is `758848282` on `WMUS_Annual_Event_SalesbyEmployee_PRD`. Its active 6:45 PM Domo report initially opened as **All Time** (`Jan 1, 2026–Jan 1, 2027`) and showed multiple districts. On January 2, 2027, its report filters were changed and Domo confirmed **Page filters saved successfully**: `District is 103` and **Month to Date**. The rendered table then contained District 103 rows only. The active schedule is enabled daily at 6:45 PM EST **including weekends**, has one recipient (Taylor Dulney), and has **Include a spreadsheet of your data as an attachment** enabled. Domo history recorded a successful manual send on January 2 at 3:56 AM EST with the Month to Date card report and one recipient. The email was not yet visible in Gmail during the immediate follow-up check, so the attachment and HQ import remain unverified. The separate 6:30 PM schedule is expired and was not re-enabled. The standalone card's **Today** view had shown no rows overnight; that was not a verified zero.

## Eunomia Automation integration plan

The implementation handoff for the separate Automation Codex session is in [`AUTOMATION-HQ-INTEGRATION-HANDOFF.md`](AUTOMATION-HQ-INTEGRATION-HANDOFF.md). It records the verified app fields, current Worker contract, outbound store-summary route still needed, and privacy-safe acceptance checks.

HQ and Eunomia Automation are separate applications. Use a small, versioned HTTPS data contract between them so either side can be changed without sharing a browser session, local database file, or Domo credential.

### Automation fields confirmed from the local app

The macOS project already has a narrow source type in `Shared/MSFPayoutView.swift`: `MSFStoreSales` contains `region`, `district`, `store`, `city`, `monthToDate`, and `today`; `MSFDomoSnapshot` adds `observedAt` and `pageTitle`. The live Domo reader returns these rows after a Today → Month to Date → Today stability check. The HQ client should filter to `district == "103"`, require the expected 18 stores and matching Today reads, then send only store IDs/labels, Today and MTD sales counts, business date, and observation time. It should leave tier payout amounts out until the current tier schedule is owner-verified.

The app tracks chat engagement in separate channels: `.warriorsPost`, `.opsMessage`, and `.opsPing` activity kinds, plus the durable `WarriorsMessageHistoryEntry` ledger (`memberID`, `timestamp`, optional source ID). The client should reduce these to per-store daily counts for Warriors posts, Ops posts, and Ops pings received, with `generatedAt` and the business date. It can join ledger member IDs to the roster's store field locally, then discard the IDs before sending. `RosterMember` does not carry district or team IDs, so the first client must send District 103 only when that district is explicitly confirmed and must not invent team attribution. Ops counters are point-in-time fields rather than a durable event ledger; send them only with that label and use the durable activity records for date-specific history. Never upload the app's `state.json`, full roster, names, chat text/fingerprints, message IDs, or screenshots.

### Direction 1: HQ results into Automation

Automation should make an outbound, read-only request to HQ when its district dashboard refreshes. This avoids exposing a listener on the Mac and works when the Mac is asleep between app sessions. The first payload should be limited to District 103 store/MSF and flip summaries:

- `schemaVersion`, `districtId`, `businessDate`, `timezone`, `generatedAt`, `source`, and a stable `snapshotId`.
- One row per store with stable store ID, store label, postpaid/prepaid totals, MSF inputs/outputs used by the existing Automation calculation, and the source refresh timestamp.
- Validation status and explicit `pending`, `verified`, or `stale` state; missing data must not be turned into zero.

HQ needs a protected read route for those approved fields. The request must use a dedicated service credential, not the browser's Access cookie. Cache by `snapshotId`, reject another district, and keep the existing Automation calculation as the authority until the mapped fields are reconciled against a real report.

### Direction 2: Automation engagement into HQ

Because HQ cannot reach a Mac-only service reliably, Automation should send an outbound HTTPS update when engagement changes and optionally retry from its next launch. Send aggregate counts by district/team/store and reporting date, plus `generatedAt`, `sourceVersion`, and an idempotency key. Do not include customer names, phone numbers, line/order IDs, credentials, or raw event logs.

HQ now exposes `POST /api/automation/engagement` for the app's outbound update and `GET /api/automation/engagement` for the HQ page to refresh the latest snapshot. The POST route uses the separate Cloudflare secret `AUTOMATION_BRIDGE_TOKEN`; it does not accept the Gmail bridge token or browser Access cookie. It accepts version 1 snapshots with `districtId: "103"`, an ISO business date, `generatedAt`, a stable `snapshotId`, and at most 200 aggregate `rows`. Each row has `scope` (`district`, `team`, or `store`), optional stable `teamId`/`storeId`, and numeric `metrics`. It rejects other districts, extra row fields, invalid values and stale snapshots; repeating the current `snapshotId` is idempotent. The GET route is protected by Cloudflare Access. The Sources & Setup page has **Check for update** to read and show the latest stored engagement snapshot. The endpoint remains inactive for app writes until the dedicated secret is configured and Automation has its outbound client.

Direction 1 still depends on the exact store/MSF source being available in HQ. The next route should expose only the reconciled, approved District 103 daily store/flip summary to Automation, using the same dedicated service credential. It must not be built on unverified Domo links or reinterpret the employee feed as store totals.

### Build and reconciliation sequence

1. Confirm where Automation runs when it is expected to sync (Mac app only, or a hosted service) and identify its existing source of MSF/store flips and engagement totals.
2. Map those exact source fields to the payload above and record sample values for one store and one business date. Do not infer metric definitions from the UI labels.
3. Configure `AUTOMATION_BRIDGE_TOKEN` as a Cloudflare Worker secret and add the matching outbound client in Automation. Keep it separate from `GMAIL_BRIDGE_TOKEN` and browser Access.
4. Add an outbound client and retry queue in Automation. Use HTTPS, idempotency keys, bounded retries, and visible last-sync state.
5. Reconcile one District 103 day against the existing Automation and HQ values before enabling recurring sync. Then expand to all 18 stores and add engagement summaries.

No Automation data route or credential is configured yet. The engagement receive route and HQ refresh control are implemented, but the Mac app still needs its outbound client and the Cloudflare secret before data can appear. The request to "pull" engagement is implemented as HQ reading the latest securely received aggregate snapshot; Automation pushes updates because a Mac-only app cannot be polled reliably from the hosted HQ Worker.

## Source semantics to confirm

Before importing anything, verify each report's title, tenant, dataset, district, dates, columns, scope and refresh time. Employee reports use Home District AND Active status. Official store/district totals retain legitimate historical sales even if the employee is no longer active. An absent report/row is pending, not zero. A blank numeric cell is only zero when the source row and scope are independently verified.

For Store / Postpaid by Store, Today values must be stable across repeat reads; MTD less Today must reconcile to the completed-day opening. Do not infer values from an hourly screenshot or combine incompatible periods. Health Scorecard colors come from the native report. Application Intelligence should use aggregate distributions only and must not retain order/customer identifiers.

## Current limitations

The portal syncs source links through protected Cloudflare KV and can import a district-filtered employee CSV snapshot. It does not authenticate to DOMO, download the report, or refresh it automatically. The CSV lacks a source date and Active status, so the displayed snapshot needs independent reconciliation before anyone treats it as an official result. Other report views still need their own schemas and ingestion paths.

The implementation guide mentions a separate Momentum dashboard source package (dashboard/, reader/, publisher/, employee-hub/). That code was not included in the provided workspace attachments, so none of its data pipeline or authentication behavior has been copied into this app.
