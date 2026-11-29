import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};
const { loadState, recordScreening, deleteReferral, clearState, exportReferral, setReferralStatus } = await import('../public/src/storage.js');

beforeEach(() => store.clear());

test('screening records persist and can be inspected after reload', () => {
  const { referral } = recordScreening({ gestationalWeeks: 32, systolic: 165, diastolic: 108, severeHeadache: true });
  const restored = loadState();
  assert.equal(restored.visits.length, 1);
  assert.equal(restored.referrals[0].screening.level, 'red');
  assert.equal(exportReferral(restored.referrals[0]).includes('SEVERE_BP'), true);
});

test('handover status closes the PM completion loop', () => {
  const { referral } = recordScreening({ gestationalWeeks: 24, systolic: 120, diastolic: 80 });
  setReferralStatus(referral.id, 'handed-over');
  assert.equal(loadState().referrals[0].status, 'handed-over');
});

test('records can be deleted and all local data reset', () => {
  const first = recordScreening({ gestationalWeeks: 24, systolic: 120, diastolic: 80 }).referral;
  recordScreening({ gestationalWeeks: 25, systolic: 122, diastolic: 81 });
  deleteReferral(first.id);
  assert.equal(loadState().referrals.length, 1);
  clearState();
  assert.deepEqual(loadState(), { version: 1, visits: [], referrals: [] });
});

test('product UI exposes onboarding, detail, export, metrics and reset controls', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  for (const id of ['onboarding', 'dashboard-stats', 'bp-chart', 'record-dialog', 'export-json', 'export-csv', 'reset-data']) assert.ok(html.includes(`id="${id}"`));
  for (const fn of ['renderDashboard', 'renderChart', 'openRecord', 'exportAll', 'deleteReferral', 'clearState']) assert.ok(app.includes(fn));
});
