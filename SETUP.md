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

This uses Google Apps Script to check Gmail hourly. No email domain is needed. The script uses Gmail read-only access and sends only a matching `Results by Employee Combined.csv` to HQ. The Worker filters to District 103 and stores aggregate/team totals only. It does not modify or delete messages. Other reports still need their own verified CSV schemas.

1. In Cloudflare, open **Workers & Pages → eunomia-hq → Settings → Variables and Secrets**. Add secret `GMAIL_BRIDGE_TOKEN` with a long random value generated privately. Do not put it in Git or send it in chat.
2. In **Zero Trust → Access → Applications**, add a path-specific application for `https://eunomia-hq.tdulney912.workers.dev/api/gmail-ingest`. Add a **Bypass** policy for this exact path. The Worker still requires the `GMAIL_BRIDGE_TOKEN` bearer value. Keep the rest of HQ behind its current Access app.
3. Go to <https://script.google.com> and create a project named **Eunomia HQ Gmail Bridge**.
4. Open **Project Settings**, turn on **Show appsscript.json manifest file**. Replace its contents with `google-gmail-bridge/appsscript.json`. Add the **Gmail API** under **Services**.
5. Replace `Code.gs` with `google-gmail-bridge/Code.gs`.
6. Under **Project Settings → Script Properties**, add:
   - `HQ_INGEST_URL` = `https://eunomia-hq.tdulney912.workers.dev/api/gmail-ingest`
   - `HQ_BRIDGE_TOKEN` = the same private token from Cloudflare
   - `DOMO_FROM` = the exact sender address shown on a DOMO report email
7. Select `syncDomoReports` and click **Run** once to authorize Gmail read-only access and test a matching email. Then run `installHourlyTrigger` once to create the hourly check.
8. Verify a successful import in HQ’s People & Performance view. If the first email isn’t present yet, wait for the first scheduled DOMO report, copy its exact From address into `DOMO_FROM`, then run the test again. The bridge stores District 103 employee IDs, names, team/store, job title, tenure, category and parsed report metrics so HQ can render the employee leaderboard. It does not store the original CSV attachment.

Google time-driven triggers can run slightly later than the exact hour. The script tracks message IDs to avoid re-importing the same email. [Apps Script Gmail access](https://developers.google.com/apps-script/reference/gmail/gmail-app.html) · [Hourly triggers](https://developers.google.com/apps-script/reference/script/clock-trigger-builder.html)

The hourly sales source is the **TL Team Performance app → Hourly Sales Dashboard**. Schedule the report from that app for District 103 and all 18 in-scope stores at :15 from 9:15 AM through 9:15 PM. The existing Gmail bridge only accepts Results by Employee Combined; HQ will not import hourly reports until the email bridge is extended with the exact hourly CSV columns and parser. Do not schedule the similarly named Sales by Hour drilldown as the hourly dashboard feed. HQ also recognizes the old hourly source URL for the Sales by Hour card and replaces that saved `hourly_dashboard` link with the TL Team Performance app URL when it next loads with Access authorization; the separate Sales by Hour drilldown source slot is left alone.

## Source semantics to confirm

Before importing anything, verify each report's title, tenant, dataset, district, dates, columns, scope and refresh time. Employee reports use Home District AND Active status. Official store/district totals retain legitimate historical sales even if the employee is no longer active. An absent report/row is pending, not zero. A blank numeric cell is only zero when the source row and scope are independently verified.

For Store / Postpaid by Store, Today values must be stable across repeat reads; MTD less Today must reconcile to the completed-day opening. Do not infer values from an hourly screenshot or combine incompatible periods. Health Scorecard colors come from the native report. Application Intelligence should use aggregate distributions only and must not retain order/customer identifiers.

## Current limitations

The portal syncs source links through protected Cloudflare KV and can import a district-filtered employee CSV snapshot. It does not authenticate to DOMO, download the report, or refresh it automatically. The CSV lacks a source date and Active status, so the displayed snapshot needs independent reconciliation before anyone treats it as an official result. Other report views still need their own schemas and ingestion paths.

The implementation guide mentions a separate Momentum dashboard source package (dashboard/, reader/, publisher/, employee-hub/). That code was not included in the provided workspace attachments, so none of its data pipeline or authentication behavior has been copied into this app.
