import { buildReferral, validateReferral } from './engine.js';

const KEY = 'maternal-screen-state-v1';

function emptyState() {
  return { version: 1, visits: [], referrals: [] };
}

export function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.visits) || !Array.isArray(parsed.referrals)) return emptyState();
    return parsed;
  } catch {
    return emptyState();
  }
}

export function saveState(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
  return state;
}

export function recordScreening(answers, options = {}) {
  const state = loadState();
  const createdAt = new Date().toISOString();
  const id = options.id || (globalThis.crypto?.randomUUID?.() || `MS-${Date.now().toString(36)}`).toUpperCase();
  const referral = buildReferral(answers, options.result, {
    id,
    createdAt,
    patientLabel: options.patientLabel,
    status: 'pending',
  });
  const visit = { id, createdAt, answers: referral.answers, screening: referral.screening };
  state.visits.unshift(visit);
  state.referrals.unshift(referral);
  state.visits = state.visits.slice(0, 100);
  state.referrals = state.referrals.slice(0, 100);
  saveState(state);
  return { state, visit, referral };
}

export function setReferralStatus(id, status) {
  if (!['pending', 'handed-over'].includes(status)) throw new Error('Invalid referral status');
  const state = loadState();
  const referral = state.referrals.find((item) => item.id === id);
  if (!referral) throw new Error('Referral not found');
  referral.status = status;
  validateReferral(referral);
  saveState(state);
  return state;
}

export function deleteReferral(id) {
  const state = loadState();
  state.referrals = state.referrals.filter((item) => item.id !== id);
  state.visits = state.visits.filter((item) => item.id !== id);
  saveState(state);
  return state;
}

export function clearState() {
  const state = emptyState();
  saveState(state);
  return state;
}

export function exportReferral(referral) {
  validateReferral(referral);
  return JSON.stringify(referral, null, 2);
}
