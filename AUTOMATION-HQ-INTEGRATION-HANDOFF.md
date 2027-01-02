# Eunomia Automation ↔ Eunomia • HQ 1.0 handoff

This is the implementation handoff for the separate Codex session working on Eunomia Automation. The projects are separate; do not assume this repository's chat history or credentials are available in that session.

## Direction and ownership

- **Automation → HQ: chat engagement.** Automation sends aggregate chat engagement counts to HQ. Do not send names, roster records, chat text, message fingerprints, message IDs, screenshots, or the local `state.json` file.
- **HQ → Automation: MSF and store flip inputs.** HQ owns the verified District 103 store snapshot. The Mac app should make an authenticated outbound HTTPS request to HQ when it needs the latest snapshot. Do not expose a Mac listener or require the Mac to stay awake for HQ to reach it.
- Each side has its own display and can show the last successful sync time, business date, source freshness, and pending/stale state. Missing data must stay missing, not become zero.

## HQ implementation that exists

`POST https://eunomia-hq.tdulney912.workers.dev/api/automation/engagement` accepts a version 1 engagement snapshot. It requires the Cloudflare Worker secret `AUTOMATION_BRIDGE_TOKEN` in `Authorization: Bearer …`. The value is not in this repository and must never be pasted into chat or Git.

The request shape is:

```json
{
  "schemaVersion": 1,
  "districtId": "103",
  "snapshotId": "stable-idempotency-key",
  "businessDate": "2027-01-02",
  "generatedAt": "2027-01-02T14:15:00Z",
  "sourceVersion": "automation-build-or-schema-version",
  "rows": [
    {
      "scope": "store",
      "storeId": "2543",
      "metrics": {
        "warriorsPosts": 4,
        "opsPosts": 2,
        "opsPingsReceived": 1
      }
    }
  ]
}
```

The Worker currently accepts `district`, `team`, or `store` aggregate rows, up to 200 rows, numeric metrics only, rejects other districts and invalid/stale snapshots, and treats a repeated `snapshotId` as an idempotent duplicate. `GET /api/automation/engagement` is protected by Cloudflare Access for the HQ page. The Worker secret must be configured in Cloudflare production before Automation can post.

## Automation source fields confirmed

In the macOS source tree, `Shared/MSFPayoutView.swift` defines:

- `MSFStoreSales`: `region`, `district`, `store`, `city`, `monthToDate`, `today`.
- `MSFDomoSnapshot`: `rows`, `observedAt`, `pageTitle`.
- `MacChromeDevToolsReader.readMSFDomoSnapshot()` performs a Domo read and the MSF view stores the rows locally in `@AppStorage("eunomia.msf.sales.v1")`.

For the HQ → Automation feed, HQ should return verified store rows with store ID, display label, `today`, `monthToDate`, business date, and observed time. The app should confirm District 103 and the 18-store scope before using the rows. Tier payout values and flip events should only be included after the owner verifies the current tier thresholds and payout schedule; otherwise return the raw verified counts and let the existing app calculate with its own validated tier configuration.

Automation chat tracking records separate `.warriorsPost`, `.opsMessage`, and `.opsPing` activity. Durable Warriors records use `WarriorsMessageHistoryEntry` (`memberID`, `timestamp`, optional source ID). Join member IDs to store IDs locally, aggregate by channel/store/business date, then discard the IDs. The local `RosterMember` has a store value but no explicit district or team IDs; do not invent team attribution. Current Ops post/ping counters are point-in-time values rather than a complete durable event ledger, so label those counts as point-in-time if used.

## Remaining implementation

### Automation app

1. Add a small HTTPS client that sends the aggregate chat snapshot to `/api/automation/engagement` after a successful local chat scan and on a bounded retry. It should not run on every UI redraw.
2. Store the bridge token in macOS Keychain using an Automation-specific service/account. Never place it in `UserDefaults`, `state.json`, the source, or logs.
3. Add a clear Settings connection control and status: connected, last sent, pending retry, or error. Keep app operation local if HQ is unreachable.
4. Add an HQ refresh action (and optionally a modest foreground refresh interval) that requests the store/MSF snapshot over HTTPS with the bridge credential and feeds only verified District 103 rows into the existing MSF store model.
5. Keep chat aggregates free of names and message content. Do not upload the full app snapshot.

### HQ Worker and portal

1. Add a documented, machine-authenticated `GET /api/automation/store-summary` route using the dedicated automation bridge credential. It must return only the latest verified District 103 store snapshot.
2. Add a controlled ingestion path for the approved store/MSF Domo data. Current HQ KV contains employee summaries and chat engagement; it does not yet contain the verified store/MSF snapshot needed by the new route.
3. Store business date, source timestamp, snapshot ID, and validation state with the store rows. Reject stale snapshots, other districts, duplicate store IDs, and incomplete store scope. Keep missing values as pending.
4. Add HQ presentation for channel engagement aggregates and source/sync freshness. Join store-level data by store ID; only show team totals when an authoritative store-to-team mapping is present.

## Current external blocker

The TL Team Performance Sales by Hour card is not yet a usable HQ store feed. At the latest check, its Today and All Time views both showed zero, and the `storenumber` filter had no values. The 11 older hourly subscriptions point to card `597943500` on the wrong dataset and remain disabled. Do not use those subscriptions as store/MSF data. The separate Automation Domo reader's current source and the HQ source must be reconciled before enabling this flow.

## Acceptance checks

- A real chat scan posts one District 103 aggregate snapshot; the HQ page shows the counts and received time without exposing a person's name or chat content.
- Repeating the same `snapshotId` does not create a second snapshot; an older `generatedAt` is rejected.
- HQ provides the Mac app a verified District 103 snapshot with the expected store scope and a clear business date/source time.
- The app uses the returned counts in MSF/store-flip views only after reconciliation against the existing Domo scan. No unverified payout tier is treated as official.
- Both apps show an explicit last-sync or pending/error state and continue to work locally when the other endpoint is unavailable.
