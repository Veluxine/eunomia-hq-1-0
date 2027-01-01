# Eunomia • HQ 1.0 — access and source handoff

## Links to provide

For each report below, provide its **full URL from the new district's DOMO tenant** (page/card/report link), and confirm the tenant login already has permission to view and export it. Paste links in the portal's Sources & Setup view; they stay in browser-local storage. Do not send passwords, cookies, API tokens, or customer/order-level data.

| # | Exact source report | What the portal needs | Destination |
|---:|---|---|---|
| 1 | Sales Dashboard → Results by Employee Combined | Yesterday, WTD through yesterday, closed-day MTD, comparable prior month, verified active roster; Home District + Active filters | People & Performance |
| 2 | Sales Dashboard → Leadership Table | District scope; Team grouping and Store grouping; Yesterday, WTD, MTD, comparable prior month | District Performance |
| 3 | Store / Postpaid by Store | District; Today, MTD, then Today again; all in-scope store rows and refresh time | Sales & MSF Live |
| 4 | Sales Dashboard → Sales by Hour drilldown | District/date range; all time intervals; native hour labels, signed net sales and line type | Sales Intelligence |
| 5 | DM Team Performance → Health Scorecard | Native district/team performance and operations cards with actual labels/colors | District Performance |
| 6 | Hourly dashboard → Sales by Hour | Today, district, exact in-scope store IDs | Sales & MSF Live |
| 7 | Hourly dashboard → Postpaid by Employee | Today, district, active roster identity coverage | People & Performance |
| 8 | Hourly dashboard → Prepaid Activations by Employee | Today, district, active roster identity coverage | People & Performance |
| 9 | Chargeback by Chargeback Date → Postpaid RAW | District and approved carriers; completed-day range; export for aggregate-only processing | Sales Intelligence |
| 10 | OSL learning → Learning by Employee | District + Active; table/export including open or overdue fields where available | Operations & Readiness |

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

### Connect this project to your Cloudflare account through Wrangler

The project now contains `wrangler.jsonc`, naming a Worker `eunomia-hq` and serving only `public/`. To authorize your local Mac without sending an API token in chat:

1. Open Terminal and change to this project folder.
2. Run `npx wrangler login` and complete Cloudflare's browser sign-in yourself.
3. Run `npx wrangler whoami` and check that it names the intended account.
4. Tell me Wrangler is connected. I can then continue changing these source files and deploy when you request it.

To deploy the current preview, the command is `npx wrangler deploy`. This deploys a public static preview to the `eunomia-hq.<your-account-subdomain>.workers.dev` address. Do not use that preview for real district data; authentication, protected data routes and the approved connector are not implemented yet. A GitHub connection is optional and only needed if you want Cloudflare to automatically deploy every push.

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

## Source semantics to confirm

Before importing anything, verify each report's title, tenant, dataset, district, dates, columns, scope and refresh time. Employee reports use Home District AND Active status. Official store/district totals retain legitimate historical sales even if the employee is no longer active. An absent report/row is pending, not zero. A blank numeric cell is only zero when the source row and scope are independently verified.

For Store / Postpaid by Store, Today values must be stable across repeat reads; MTD less Today must reconcile to the completed-day opening. Do not infer values from an hourly screenshot or combine incompatible periods. Health Scorecard colors come from the native report. Application Intelligence should use aggregate distributions only and must not retain order/customer identifiers.

## Current limitations

This is a static local UI shell. It opens configured source links but does not authenticate, export, scrape, ingest, validate, or publish DOMO data. Its localStorage values are not a shared configuration and should be re-entered on another browser. Production use requires the authorized connector, district-specific schema mapping, local private snapshot storage, server-side access control for the whole portal and data/API routes, and validation against a synthetic fixture plus a separately reconciled approved snapshot.

The implementation guide mentions a separate Momentum dashboard source package (dashboard/, reader/, publisher/, employee-hub/). That code was not included in the provided workspace attachments, so none of its data pipeline or authentication behavior has been copied into this app.
