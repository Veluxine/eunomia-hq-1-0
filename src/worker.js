import { summarizeEmployeeCsv } from './employee-csv.js';

const SOURCE_KEY = 'portal-source-links:v1';
const EMPLOYEE_KEY = 'employee-summary:v1';
const EMPLOYEE_PREFIX = `${EMPLOYEE_KEY}:`;
const AUTOMATION_ENGAGEMENT_KEY = 'automation-engagement:v1';
const EMPLOYEE_GOALS_KEY = 'employee-goals:v1';
const EMPLOYEE_GOAL_METRICS = new Set([
  'Hours Worked', 'Postpaid', 'Close Rate', 'BYOD', 'Prepaid', 'PrepaidWARP',
  'Accessory Sales', 'Port Rate', 'Upgrade Rate', 'AutoPay Rate', 'Transactions',
  'MPT', 'HPA', 'APS', 'Postpaid Trend'
]);
const SOURCE_IDS = new Set([
  'employee', 'store', 'hourly_drill', 'health', 'hourly_dashboard',
  'postpaid_employee', 'prepaid_employee', 'raw', 'leadership'
]);

let cachedKeys;
let cachedKeysFor = '';
let cachedKeysAt = 0;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function periodKey(period) {
  const slug = String(period).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  return `${EMPLOYEE_PREFIX}${slug || 'unspecified'}`;
}

async function storeSnapshot(kv, snapshot) {
  await Promise.all([
    kv.put(EMPLOYEE_KEY, JSON.stringify(snapshot)),
    kv.put(periodKey(snapshot.period), JSON.stringify(snapshot))
  ]);
}

async function readSnapshots(kv) {
  const listed = await kv.list({ prefix: EMPLOYEE_PREFIX, limit: 50 });
  const snapshots = {};
  for (const item of listed.keys) {
    const snapshot = await kv.get(item.name, 'json');
    if (snapshot) snapshots[snapshot.period] = snapshot;
  }
  return { snapshot: await kv.get(EMPLOYEE_KEY, 'json'), snapshots };
}

function decodeBase64Url(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function accessKey(teamDomain, kid) {
  const now = Date.now();
  if (cachedKeysFor !== teamDomain || now - cachedKeysAt > 300_000 || !cachedKeys?.some(key => key.kid === kid)) {
    const response = await fetch(`${teamDomain}/cdn-cgi/access/certs`, { cf: { cacheTtl: 300 } });
    if (!response.ok) throw new Error('Access signing keys unavailable');
    const body = await response.json();
    cachedKeys = Array.isArray(body.keys) ? body.keys : [];
    cachedKeysFor = teamDomain;
    cachedKeysAt = now;
  }
  const key = cachedKeys.find(candidate => candidate.kid === kid && candidate.kty === 'RSA' && candidate.alg === 'RS256');
  if (!key) throw new Error('Access signing key not found');
  return crypto.subtle.importKey('jwk', key, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
}

async function isAuthorized(request, env) {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;
  let teamDomain;
  try {
    const team = new URL(env.ACCESS_TEAM_DOMAIN);
    if (team.protocol !== 'https:' || !team.hostname.endsWith('.cloudflareaccess.com')) return false;
    teamDomain = team.origin;
  } catch { return false; }

  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'RS256' || !header.kid || claims.iss !== teamDomain || !aud.includes(env.ACCESS_AUD)) return false;
    if (typeof claims.exp !== 'number' || claims.exp <= now || (typeof claims.nbf === 'number' && claims.nbf > now)) return false;
    const key = await accessKey(teamDomain, header.kid);
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decodeBase64Url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  } catch { return false; }
}

function validLinks(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const links = {};
  for (const [id, raw] of Object.entries(value)) {
    if (!SOURCE_IDS.has(id) || typeof raw !== 'string' || raw.length > 2048) return null;
    let url;
    try { url = new URL(raw); } catch { return null; }
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    links[id] = url.href;
  }
  return links;
}

function validEmployeeGoals(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !value.metrics || typeof value.metrics !== 'object' || Array.isArray(value.metrics)) return null;
  const metrics = {};
  for (const [name, targets] of Object.entries(value.metrics)) {
    if (!EMPLOYEE_GOAL_METRICS.has(name) || !targets || typeof targets !== 'object' || Array.isArray(targets)) return null;
    const normalized = {};
    for (const key of ['fullTime', 'partTime']) {
      const target = targets[key];
      if (target !== null && (typeof target !== 'number' || !Number.isFinite(target) || target < 0 || target > 1e9)) return null;
      normalized[key] = target;
    }
    if (Object.keys(targets).some(key => !['fullTime', 'partTime'].includes(key))) return null;
    metrics[name] = normalized;
  }
  return { schemaVersion: 1, metrics };
}

function validateEngagementSnapshot(body, district) {
  if (!body || body.schemaVersion !== 1 || body.districtId !== district) return null;
  if (typeof body.snapshotId !== 'string' || !/^[a-zA-Z0-9._:-]{8,120}$/.test(body.snapshotId)) return null;
  if (typeof body.businessDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.businessDate)) return null;
  if (typeof body.generatedAt !== 'string' || !Number.isFinite(Date.parse(body.generatedAt))) return null;
  if (!Array.isArray(body.rows) || body.rows.length > 200) return null;
  const rows = [];
  for (const row of body.rows) {
    if (!row || !['district', 'team', 'store'].includes(row.scope)) return null;
    if (Object.keys(row).some(key => !['scope', 'teamId', 'storeId', 'metrics'].includes(key))) return null;
    if (row.scope === 'team' && (typeof row.teamId !== 'string' || !/^[A-Za-z0-9_-]{1,24}$/.test(row.teamId))) return null;
    if (row.scope === 'store' && (typeof row.storeId !== 'string' || !/^[A-Za-z0-9_-]{1,24}$/.test(row.storeId))) return null;
    if (row.teamId !== undefined && (typeof row.teamId !== 'string' || !/^[A-Za-z0-9_-]{1,24}$/.test(row.teamId))) return null;
    if (row.storeId !== undefined && (typeof row.storeId !== 'string' || !/^[A-Za-z0-9_-]{1,24}$/.test(row.storeId))) return null;
    if (!row.metrics || typeof row.metrics !== 'object' || Array.isArray(row.metrics)) return null;
    const metrics = Object.entries(row.metrics);
    if (!metrics.length || metrics.length > 24 || metrics.some(([key, value]) => !/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(key) || typeof value !== 'number' || !Number.isFinite(value))) return null;
    rows.push({ scope: row.scope, ...(row.teamId ? { teamId: row.teamId } : {}), ...(row.storeId ? { storeId: row.storeId } : {}), metrics: Object.fromEntries(metrics) });
  }
  return {
    schemaVersion: 1,
    districtId: district,
    snapshotId: body.snapshotId,
    businessDate: body.businessDate,
    generatedAt: new Date(body.generatedAt).toISOString(),
    sourceVersion: typeof body.sourceVersion === 'string' ? body.sourceVersion.slice(0, 80) : 'unspecified',
    rows,
    receivedAt: new Date().toISOString()
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (url.pathname === '/api/employee-goals') {
      if (!env.SOURCE_LINKS) return json({ error: 'cloud_storage_not_configured' }, 503);
      if (request.method !== 'GET' && request.method !== 'PUT') return json({ error: 'method_not_allowed' }, 405);
      if (!await isAuthorized(request, env)) return json({ error: 'cloud_access_required' }, 403);
      if (request.method === 'GET') return json({ goals: (await env.SOURCE_LINKS.get(EMPLOYEE_GOALS_KEY, 'json')) || { schemaVersion: 1, metrics: {} } });
      if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ error: 'invalid_content_type' }, 415);
      let body;
      try {
        const raw = await request.text();
        if (raw.length > 20_000) return json({ error: 'request_too_large' }, 413);
        body = JSON.parse(raw);
      } catch { return json({ error: 'invalid_json' }, 400); }
      const goals = validEmployeeGoals(body);
      if (!goals) return json({ error: 'invalid_employee_goals' }, 400);
      await env.SOURCE_LINKS.put(EMPLOYEE_GOALS_KEY, JSON.stringify(goals));
      return json({ ok: true, goals });
    }
    if (url.pathname === '/api/automation/engagement') {
      if (!env.SOURCE_LINKS || !env.HQ_DISTRICT_ID) return json({ error: 'cloud_storage_not_configured' }, 503);
      if (request.method === 'GET') {
        if (!await isAuthorized(request, env)) return json({ error: 'cloud_access_required' }, 403);
        return json({ snapshot: await env.SOURCE_LINKS.get(AUTOMATION_ENGAGEMENT_KEY, 'json') });
      }
      if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
      const authorization = request.headers.get('authorization') || '';
      if (!env.AUTOMATION_BRIDGE_TOKEN || authorization !== `Bearer ${env.AUTOMATION_BRIDGE_TOKEN}`) return json({ error: 'automation_auth_required' }, 403);
      if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ error: 'invalid_content_type' }, 415);
      let body;
      try {
        const raw = await request.text();
        if (raw.length > 64_000) return json({ error: 'request_too_large' }, 413);
        body = JSON.parse(raw);
      } catch { return json({ error: 'invalid_json' }, 400); }
      const snapshot = validateEngagementSnapshot(body, env.HQ_DISTRICT_ID);
      if (!snapshot) return json({ error: 'invalid_engagement_snapshot' }, 400);
      const existing = await env.SOURCE_LINKS.get(AUTOMATION_ENGAGEMENT_KEY, 'json');
      if (existing?.snapshotId === snapshot.snapshotId) return json({ ok: true, duplicate: true, receivedAt: existing.receivedAt });
      if (existing && Date.parse(snapshot.generatedAt) < Date.parse(existing.generatedAt)) return json({ error: 'stale_snapshot' }, 409);
      await env.SOURCE_LINKS.put(AUTOMATION_ENGAGEMENT_KEY, JSON.stringify(snapshot));
      return json({ ok: true, snapshotId: snapshot.snapshotId, receivedAt: snapshot.receivedAt });
    }
    if (url.pathname === '/api/gmail-ingest') {
      if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
      const auth = request.headers.get('authorization') || '';
      const expected = env.GMAIL_BRIDGE_TOKEN || '';
      if (!expected || auth !== `Bearer ${expected}`) return json({ error: 'bridge_auth_required' }, 403);
      if (!env.SOURCE_LINKS || !env.HQ_DISTRICT_ID) return json({ error: 'cloud_storage_not_configured' }, 503);
      if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ error: 'invalid_content_type' }, 415);
      let body;
      try {
        const raw = await request.text();
        if (raw.length > 2_200_000) return json({ error: 'request_too_large' }, 413);
        body = JSON.parse(raw);
      } catch { return json({ error: 'invalid_json' }, 400); }
      if (!body || typeof body.csv !== 'string' || body.csv.length > 2_000_000 || typeof body.messageId !== 'string' || typeof body.subject !== 'string') return json({ error: 'invalid_import' }, 400);
      const period = typeof body.period === 'string' && body.period.trim() ? body.period.trim() : 'Domo report';
      let snapshot;
      try { snapshot = summarizeEmployeeCsv(body.csv, env.HQ_DISTRICT_ID, period); }
      catch { return json({ error: 'wrong_report_columns_or_district' }, 400); }
      snapshot.delivery = 'gmail';
      snapshot.subject = body.subject.slice(0, 180);
      snapshot.messageId = body.messageId.slice(0, 180);
      await storeSnapshot(env.SOURCE_LINKS, snapshot);
      return json({ ok: true, rows: snapshot.reportRows });
    }
    if (!['/api/source-links', '/api/employee-summary'].includes(url.pathname)) return json({ error: 'not_found' }, 404);
    if (request.method !== 'GET' && !(url.pathname === '/api/source-links' && request.method === 'PUT') && !(url.pathname === '/api/employee-summary' && request.method === 'POST')) return json({ error: 'method_not_allowed' }, 405);
    if (!env.SOURCE_LINKS) return json({ error: 'cloud_storage_not_configured' }, 503);
    if (!await isAuthorized(request, env)) return json({ error: 'cloud_access_required' }, 403);

    if (url.pathname === '/api/employee-summary') {
      if (request.method === 'GET') return json(await readSnapshots(env.SOURCE_LINKS));
      if (request.headers.get('origin') !== url.origin) return json({ error: 'wrong_origin' }, 403);
      const type = request.headers.get('content-type') || '';
      if (!type.startsWith('application/json')) return json({ error: 'invalid_content_type' }, 415);
      let body;
      try {
        const raw = await request.text();
        if (raw.length > 2_200_000) return json({ error: 'request_too_large' }, 413);
        body = JSON.parse(raw);
      } catch { return json({ error: 'invalid_json' }, 400); }
      if (!body || typeof body.csv !== 'string' || body.csv.length > 2_000_000 || typeof body.district !== 'string' || typeof body.period !== 'string') return json({ error: 'invalid_import' }, 400);
      if (!env.HQ_DISTRICT_ID || body.district.trim() !== env.HQ_DISTRICT_ID) return json({ error: 'wrong_district' }, 400);
      let snapshot;
      try { snapshot = summarizeEmployeeCsv(body.csv, body.district.trim(), body.period.trim()); }
      catch (error) { return json({ error: error.message || 'invalid_import' }, 400); }
      await storeSnapshot(env.SOURCE_LINKS, snapshot);
      return json({ ok: true, snapshot });
    }

    if (request.method === 'GET') {
      const stored = await env.SOURCE_LINKS.get(SOURCE_KEY, 'json');
      return json({ links: validLinks(stored?.links) || {} });
    }

    const raw = await request.text();
    if (raw.length > 32_768) return json({ error: 'request_too_large' }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ error: 'invalid_json' }, 400); }
    const links = validLinks(body?.links);
    if (!links) return json({ error: 'invalid_source_links' }, 400);
    await env.SOURCE_LINKS.put(SOURCE_KEY, JSON.stringify({ links, updatedAt: new Date().toISOString() }));
    return json({ ok: true, links });
  }
};
