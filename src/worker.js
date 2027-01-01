const SOURCE_KEY = 'portal-source-links:v1';
const SOURCE_IDS = new Set([
  'employee', 'store', 'hourly_drill', 'health', 'hourly_dashboard',
  'postpaid_employee', 'prepaid_employee', 'raw'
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/source-links') return env.ASSETS.fetch(request);
    if (!['GET', 'PUT'].includes(request.method)) return json({ error: 'method_not_allowed' }, 405);
    if (!env.SOURCE_LINKS) return json({ error: 'cloud_storage_not_configured' }, 503);
    if (!await isAuthorized(request, env)) return json({ error: 'cloud_access_required' }, 403);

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
