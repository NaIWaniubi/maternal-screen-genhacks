import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { screenMaternal, buildReferral, validateReferral, trendFor, normalizeAnswers } from '../public/src/engine.js';

const normal = { gestationalWeeks: 24, systolic: 118, diastolic: 76, bleeding: 'none', fetalMovement: 'normal' };

test('routine antenatal screen is green', () => {
  const result = screenMaternal(normal);
  assert.equal(result.level, 'green');
  assert.equal(result.route.urgency, 'routine');
  assert.equal(result.reasons.length, 0);
});

test('severe systolic BP is always red', () => {
  assert.equal(screenMaternal({ ...normal, systolic: 160 }).level, 'red');
});

test('severe diastolic BP is always red', () => {
  assert.equal(screenMaternal({ ...normal, diastolic: 110 }).level, 'red');
});

test('severe headache is red even without BP', () => {
  assert.equal(screenMaternal({ ...normal, systolic: null, diastolic: null, severeHeadache: true }).level, 'red');
});

test('visual disturbance is red', () => {
  assert.equal(screenMaternal({ ...normal, visualDisturbance: true }).level, 'red');
});

test('reduced fetal movement at 28 weeks is red', () => {
  assert.equal(screenMaternal({ ...normal, gestationalWeeks: 28, fetalMovement: 'reduced' }).level, 'red');
});

test('reduced fetal movement at 35 weeks is red', () => {
  assert.equal(screenMaternal({ ...normal, gestationalWeeks: 35, fetalMovement: 'reduced' }).level, 'red');
});

test('reduced fetal movement before 28 weeks is yellow', () => {
  assert.equal(screenMaternal({ ...normal, gestationalWeeks: 20, fetalMovement: 'reduced' }).level, 'yellow');
});

test('missing BP cannot produce a green result', () => {
  const result = screenMaternal({ ...normal, systolic: null, diastolic: null });
  assert.equal(result.level, 'yellow');
  assert.ok(result.reasons.some((reason) => reason.code === 'MISSING_CRITICAL'));
});

test('red result is not downgraded by missing gestational age', () => {
  const result = screenMaternal({ ...normal, gestationalWeeks: null, systolic: 170, diastolic: 100 });
  assert.equal(result.level, 'red');
});

test('heavy bleeding is red', () => {
  assert.equal(screenMaternal({ ...normal, bleeding: 'heavy' }).level, 'red');
});

test('raised non-severe BP is yellow with same-day route', () => {
  const result = screenMaternal({ ...normal, systolic: 146, diastolic: 94 });
  assert.equal(result.level, 'yellow');
  assert.equal(result.route.urgency, 'same-day');
});

test('moderate bleeding and leaking fluid both appear as reasons', () => {
  const result = screenMaternal({ ...normal, bleeding: 'moderate', leakingFluid: true });
  assert.equal(result.level, 'yellow');
  assert.deepEqual(result.reasons.map((reason) => reason.code).sort(), ['BLEEDING', 'FLUID_LEAK']);
});

test('answers are normalized and bounded', () => {
  const result = normalizeAnswers({ gestationalWeeks: 999, systolic: -4, diastolic: 'bad', bleeding: 'unknown' });
  assert.equal(result.gestationalWeeks, 45);
  assert.equal(result.systolic, 50);
  assert.equal(result.diastolic, null);
  assert.equal(result.bleeding, 'none');
});

test('referral JSON round-trips without losing rule outcomes', () => {
  const referral = buildReferral({ ...normal, systolic: 165, diastolic: 105, visualDisturbance: true }, undefined, { id: 'MS-TEST' });
  const restored = JSON.parse(JSON.stringify(referral));
  assert.equal(validateReferral(restored), true);
  assert.equal(restored.id, 'MS-TEST');
  assert.equal(restored.screening.level, 'red');
  assert.ok(restored.screening.reasons.some((reason) => reason.code === 'NEUROLOGIC'));
});

test('invalid referral schema is rejected', () => {
  assert.throws(() => validateReferral({ schema: 'wrong' }), /Invalid referral schema/);
});

test('longitudinal trend calculates BP deltas', () => {
  const first = buildReferral(normal, undefined, { id: 'A', createdAt: '2026-11-01T10:00:00.000Z' });
  const second = buildReferral({ ...normal, systolic: 128, diastolic: 82 }, undefined, { id: 'B', createdAt: '2026-11-08T10:00:00.000Z' });
  const trend = trendFor([second, first]);
  assert.equal(trend.count, 2);
  assert.equal(trend.systolicDelta, 10);
  assert.equal(trend.diastolicDelta, 6);
  assert.equal(trend.latest.id, 'B');
});

test('production shell has no external runtime dependencies', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
  assert.equal(/https?:\/\//.test(html), false);
  assert.equal(/@import|url\(https?:/.test(css), false);
});

test('service worker caches every application module', () => {
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  for (const file of ['./app.js', './style.css', './src/engine.js', './src/storage.js']) assert.ok(sw.includes(file));
});
