import assert from 'node:assert/strict';
import worker from '../src/worker.js';

class MemoryKV {
  values = new Map();
  async get(key, type) {
    const value = this.values.get(key);
    return value === undefined ? null : type === 'json' ? JSON.parse(value) : value;
  }
  async put(key, value) { this.values.set(key, value); }
}

const kv = new MemoryKV();
const env = { SOURCE_LINKS: kv, HQ_DISTRICT_ID: '103', AUTOMATION_BRIDGE_TOKEN: 'test-token' };
const generatedAt = new Date().toISOString();
const payload = {
  schemaVersion: 1,
  districtId: '103',
  snapshotId: 'engagement-2027-01-02-v1',
  businessDate: '2027-01-02',
  generatedAt,
  sourceVersion: 'automation-test',
  rows: [
    { scope: 'district', metrics: { engagedEmployees: 18, completedActions: 42 } },
    { scope: 'store', storeId: '2543', teamId: '103A', metrics: { engagedEmployees: 3 } }
  ]
};

async function post(body, token = 'test-token') {
  return worker.fetch(new Request('https://hq.example/api/automation/engagement', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body)
  }), env);
}

const accepted = await post(payload);
assert.equal(accepted.status, 200);
assert.equal((await accepted.json()).snapshotId, payload.snapshotId);
const duplicate = await post(payload);
assert.equal(duplicate.status, 200);
assert.equal((await duplicate.json()).duplicate, true);
assert.equal((await post({ ...payload, snapshotId: 'wrong-district-001', districtId: '104' })).status, 400);
assert.equal((await post({ ...payload, snapshotId: 'bad-fields-0001', rows: [{ scope: 'store', storeId: '2543', name: 'not-allowed', metrics: { count: 1 } }] })).status, 400);
assert.equal((await post(payload, 'wrong-token')).status, 403);
const stale = await post({ ...payload, snapshotId: 'engagement-2027-01-01-v1', generatedAt: new Date(Date.parse(generatedAt) - 60_000).toISOString() });
assert.equal(stale.status, 409);
const get = await worker.fetch(new Request('https://hq.example/api/automation/engagement'), env);
assert.equal(get.status, 403);
console.log('Automation engagement bridge: ok');
