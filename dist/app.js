import { screenMaternal, trendFor } from './src/engine.js';
import { loadState, recordScreening, setReferralStatus, exportReferral, deleteReferral, clearState } from './src/storage.js';

const $ = (selector) => document.querySelector(selector);
let currentReferral = null;

function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 2400);
}

function showPanel(name) {
  document.querySelectorAll('.panel').forEach((panel) => panel.classList.toggle('active', panel.id === `panel-${name}`));
  document.querySelectorAll('.nav-button').forEach((button) => button.classList.toggle('active', button.dataset.panel === name));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateNetwork() {
  const online = navigator.onLine;
  $('#network-label').textContent = online ? 'Offline-ready · online' : 'Offline-ready · no network';
  $('#network-detail').textContent = online ? 'Records stay on this device' : 'Screening and referrals still work';
}

function numberValue(id) {
  const value = $(id).value.trim();
  return value === '' ? null : Number(value);
}

function readForm() {
  const answers = {
    gestationalWeeks: numberValue('#gestationalWeeks'),
    systolic: numberValue('#systolic'),
    diastolic: numberValue('#diastolic'),
    bleeding: $('#bleeding').value,
    fetalMovement: $('#fetalMovement').value,
  };
  for (const checkbox of document.querySelectorAll('.symptom-grid input')) answers[checkbox.id] = checkbox.checked;
  return answers;
}

function fillForm(answers) {
  $('#patient-label').value = answers.patientLabel || '';
  for (const [id, value] of [['#gestationalWeeks', answers.gestationalWeeks], ['#systolic', answers.systolic], ['#diastolic', answers.diastolic], ['#bleeding', answers.bleeding], ['#fetalMovement', answers.fetalMovement]]) {
    $(id).value = value ?? '';
  }
  for (const checkbox of document.querySelectorAll('.symptom-grid input')) checkbox.checked = Boolean(answers[checkbox.id]);
}

const demos = {
  danger: { patientLabel: 'DEMO · severe BP', gestationalWeeks: 33, systolic: 168, diastolic: 112, bleeding: 'none', fetalMovement: 'normal', severeHeadache: true, visualDisturbance: true },
  movement: { patientLabel: 'DEMO · reduced movement', gestationalWeeks: 35, systolic: 124, diastolic: 78, bleeding: 'none', fetalMovement: 'reduced' },
  normal: { patientLabel: 'DEMO · routine ANC', gestationalWeeks: 24, systolic: 118, diastolic: 76, bleeding: 'none', fetalMovement: 'normal' },
};

function renderResult(referral) {
  currentReferral = referral;
  $('#empty-result').hidden = true;
  $('#result-content').hidden = false;
  $('#result-id').textContent = referral.id;
  $('#result-banner').className = `result-banner ${referral.screening.level}`;
  $('#level-pill').textContent = `${referral.screening.level} · ${referral.route.urgency}`;
  $('#result-title').textContent = referral.screening.disposition;
  $('#result-summary').textContent = referral.screening.level === 'red'
    ? 'Emergency obstetric assessment is required now.'
    : referral.screening.level === 'yellow'
      ? 'Same-day clinical review is required before routine care.'
      : 'No red flags detected in the answers provided.';
  $('#risk-score').textContent = referral.screening.score;
  $('#route-urgency').textContent = `${referral.route.urgency} referral`;
  $('#route-destination').textContent = referral.route.destination;
  $('#route-action').textContent = referral.route.action;

  const reasons = $('#reason-list');
  reasons.replaceChildren();
  for (const reason of referral.screening.reasons) {
    const item = document.createElement('div');
    item.className = `reason ${reason.severity}`;
    const dot = document.createElement('span');
    dot.className = 'reason-dot';
    const body = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = reason.label;
    const detail = document.createElement('p');
    detail.textContent = reason.detail;
    const code = document.createElement('code');
    code.textContent = reason.code;
    body.append(title, detail, code);
    item.append(dot, body);
    reasons.append(item);
  }
  $('#referral-json').textContent = exportReferral(referral);
}

function levelLabel(level) {
  return level === 'red' ? 'Emergency' : level === 'yellow' ? 'Same-day review' : 'Routine care';
}

function makeRecord(referral, mode) {
  const item = document.createElement('article');
  item.className = 'record-item';
  const mark = document.createElement('span');
  mark.className = `level-mark ${referral.screening.level}`;
  const body = document.createElement('div');
  const title = document.createElement('h3');
  title.textContent = `${referral.patient.label} · ${levelLabel(referral.screening.level)}`;
  const detail = document.createElement('p');
  const bp = referral.answers.systolic == null ? 'BP —' : `${referral.answers.systolic}/${referral.answers.diastolic}`;
  const weeks = referral.answers.gestationalWeeks == null ? 'GA —' : `${referral.answers.gestationalWeeks}w`;
  detail.textContent = `${bp} mmHg · ${weeks} · ${new Date(referral.createdAt).toLocaleString()}`;
  body.append(title, detail);
  body.style.cursor = 'pointer';
  body.tabIndex = 0;
  body.setAttribute('role', 'button');
  body.setAttribute('aria-label', `Open ${title.textContent}`);
  body.addEventListener('click', () => openRecord(referral.id));
  body.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openRecord(referral.id); } });
  const meta = document.createElement('div');
  meta.className = 'record-meta';
  const score = document.createElement('strong');
  score.textContent = referral.screening.score;
  const scoreLabel = document.createElement('small');
  scoreLabel.textContent = mode === 'queue' ? referral.status : 'rule weight';
  meta.append(score, scoreLabel);
  item.append(mark, body, meta);

  if (mode === 'queue') {
    const actions = document.createElement('div');
    actions.className = 'record-actions';
    actions.style.gridColumn = '2 / 4';
    const view = document.createElement('button');
    view.type = 'button';
    view.textContent = 'View referral';
    view.addEventListener('click', () => { renderResult(referral); showPanel('screen'); });
    if (referral.status === 'pending') {
      const handover = document.createElement('button');
      handover.type = 'button';
      handover.textContent = 'Mark handed over';
      handover.addEventListener('click', () => {
        setReferralStatus(referral.id, 'handed-over');
        renderAll();
        toast('Handover marked complete on this device');
      });
      actions.append(view, handover);
    } else {
      actions.append(view);
    }
    item.append(actions);
  }
  return item;
}

function markOnboarded() {
  localStorage.setItem('maternal-screen-onboarded', '1');
  $('#onboarding').hidden = true;
}

function refreshOnboarding() {
  const state = loadState();
  $('#onboarding').hidden = localStorage.getItem('maternal-screen-onboarded') === '1' || state.visits.length > 0;
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function exportAll(format) {
  const state = loadState();
  if (state.referrals.length === 0) return toast('No records to export yet');
  if (format === 'json') {
    downloadFile('maternal-screen-records.json', JSON.stringify({ schema: 'maternal-screen-export/v1', exportedAt: new Date().toISOString(), records: state.referrals }, null, 2), 'application/json');
  } else {
    const rows = [['id', 'created_at', 'patient', 'gestational_weeks', 'systolic', 'diastolic', 'level', 'score', 'status', 'reasons']];
    for (const record of state.referrals) rows.push([record.id, record.createdAt, record.patient.label, record.answers.gestationalWeeks, record.answers.systolic, record.answers.diastolic, record.screening.level, record.screening.score, record.status, record.screening.reasons.map((reason) => reason.code).join('|')]);
    downloadFile('maternal-screen-records.csv', rows.map((row) => row.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  }
  toast(`${format.toUpperCase()} export downloaded`);
}

function renderDashboard() {
  const state = loadState();
  const today = new Date().toDateString();
  const todayCount = state.referrals.filter((record) => new Date(record.createdAt).toDateString() === today).length;
  const pending = state.referrals.filter((record) => record.status === 'pending').length;
  const handedOver = state.referrals.length - pending;
  const completion = state.referrals.length ? Math.round((handedOver / state.referrals.length) * 100) : 0;
  const latest = [...state.referrals].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  const cards = [
    ['Screens today', todayCount, 'local activations'],
    ['Pending handovers', pending, 'need follow-up'],
    ['Handover completion', `${completion}%`, `${handedOver}/${state.referrals.length} closed`],
    ['Latest BP', latest?.answers.systolic == null ? '—' : `${latest.answers.systolic}/${latest.answers.diastolic}`, 'mmHg'],
  ];
  const host = $('#dashboard-stats');
  host.replaceChildren();
  for (const [label, value, detail] of cards) {
    const card = document.createElement('div');
    card.className = 'dashboard-stat';
    const small = document.createElement('small');
    small.textContent = label;
    const strong = document.createElement('strong');
    strong.textContent = value;
    const span = document.createElement('span');
    span.textContent = detail;
    card.append(small, strong, span);
    host.append(card);
  }
}

function renderChart() {
  const svg = $('#bp-chart');
  const summary = $('#chart-summary');
  svg.replaceChildren();
  const points = [...loadState().referrals]
    .filter((record) => record.answers.systolic != null)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-20);
  if (points.length === 0) {
    summary.textContent = 'No BP data yet';
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', '360'); text.setAttribute('y', '110'); text.setAttribute('text-anchor', 'middle');
    text.setAttribute('fill', '#87948f'); text.setAttribute('font-size', '13');
    text.textContent = 'Complete a screen to start the trend';
    svg.append(text);
    return;
  }
  const width = 720, height = 220, left = 42, right = 18, top = 18, bottom = 34;
  const min = 80, max = 200;
  const x = (index) => left + (points.length === 1 ? (width - left - right) / 2 : index * (width - left - right) / (points.length - 1));
  const y = (value) => top + (max - Math.max(min, Math.min(max, value))) * (height - top - bottom) / (max - min);
  for (const threshold of [140, 160]) {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', left); line.setAttribute('x2', width - right); line.setAttribute('y1', y(threshold)); line.setAttribute('y2', y(threshold));
    line.setAttribute('stroke', threshold === 160 ? '#d95b52' : '#d9a13d'); line.setAttribute('stroke-dasharray', '5 5'); line.setAttribute('opacity', '.55');
    svg.append(line);
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', 4); label.setAttribute('y', y(threshold) + 4); label.setAttribute('fill', '#7b8b84'); label.setAttribute('font-size', '10');
    label.textContent = threshold;
    svg.append(label);
  }
  const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  polyline.setAttribute('points', points.map((record, index) => `${x(index)},${y(record.answers.systolic)}`).join(' '));
  polyline.setAttribute('fill', 'none'); polyline.setAttribute('stroke', '#24665c'); polyline.setAttribute('stroke-width', '3'); polyline.setAttribute('stroke-linejoin', 'round');
  svg.append(polyline);
  points.forEach((record, index) => {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', x(index)); circle.setAttribute('cy', y(record.answers.systolic)); circle.setAttribute('r', '5');
    circle.setAttribute('fill', record.screening.level === 'red' ? '#b63b3b' : record.screening.level === 'yellow' ? '#d89a3d' : '#24665c');
    circle.setAttribute('stroke', '#fffefa'); circle.setAttribute('stroke-width', '2');
    const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    title.textContent = `${new Date(record.createdAt).toLocaleString()} · ${record.answers.systolic}/${record.answers.diastolic} · ${record.screening.level}`;
    circle.append(title);
    svg.append(circle);
  });
  summary.textContent = `${points.length} saved BP point${points.length === 1 ? '' : 's'}`;
}

function openRecord(id) {
  const record = loadState().referrals.find((item) => item.id === id);
  if (!record) return toast('Record not found');
  const content = $('#dialog-content');
  content.replaceChildren();
  const grid = document.createElement('div');
  grid.className = 'dialog-grid';
  for (const [label, value] of [['Risk', record.screening.level.toUpperCase()], ['Blood pressure', record.answers.systolic == null ? '—' : `${record.answers.systolic}/${record.answers.diastolic}`], ['Gestation', record.answers.gestationalWeeks == null ? '—' : `${record.answers.gestationalWeeks} weeks`]]) {
    const metric = document.createElement('div'); metric.className = 'dialog-metric';
    const small = document.createElement('small'); small.textContent = label;
    const strong = document.createElement('strong'); strong.textContent = value;
    metric.append(small, strong); grid.append(metric);
  }
  const reasonSection = document.createElement('section'); reasonSection.className = 'dialog-section';
  const reasonTitle = document.createElement('h3'); reasonTitle.textContent = 'Decision reasons';
  const reasonList = document.createElement('div'); reasonList.className = 'reason-list';
  for (const reason of record.screening.reasons) {
    const item = document.createElement('div'); item.className = `reason ${reason.severity}`;
    const text = document.createElement('div'); const strong = document.createElement('strong'); strong.textContent = reason.label;
    const detail = document.createElement('p'); detail.textContent = reason.detail; text.append(strong, detail); item.append(text); reasonList.append(item);
  }
  reasonSection.append(reasonTitle, reasonList);
  const jsonSection = document.createElement('section'); jsonSection.className = 'dialog-section';
  const jsonTitle = document.createElement('h3'); jsonTitle.textContent = 'Referral JSON';
  const pre = document.createElement('pre'); pre.className = 'dialog-json'; pre.textContent = exportReferral(record);
  jsonSection.append(jsonTitle, pre);
  const actions = document.createElement('div'); actions.className = 'dialog-actions';
  const download = document.createElement('button'); download.className = 'ghost small'; download.type = 'button'; download.textContent = 'Download JSON';
  download.addEventListener('click', () => downloadFile(`${record.id}.json`, exportReferral(record), 'application/json'));
  const remove = document.createElement('button'); remove.className = 'ghost small danger-button'; remove.type = 'button'; remove.textContent = 'Delete record';
  remove.addEventListener('click', () => {
    if (!confirm('Delete this local record? This cannot be undone.')) return;
    deleteReferral(record.id);
    if (currentReferral?.id === record.id) currentReferral = null;
    $('#record-dialog').close(); renderAll(); toast('Local record deleted');
  });
  actions.append(download, remove);
  if (record.status === 'pending') {
    const handover = document.createElement('button'); handover.className = 'primary small'; handover.type = 'button'; handover.textContent = 'Mark handed over';
    handover.addEventListener('click', () => { setReferralStatus(record.id, 'handed-over'); $('#record-dialog').close(); renderAll(); toast('Handover marked complete'); });
    actions.append(handover);
  }
  content.append(grid, reasonSection, jsonSection, actions);
  $('#dialog-title').textContent = `${record.patient.label} · ${levelLabel(record.screening.level)}`;
  $('#record-dialog').showModal();
}

function renderAll() {
  const state = loadState();
  const pending = state.referrals.filter((referral) => referral.status === 'pending');
  $('#queue-count').textContent = pending.length;
  $('#queue-summary').textContent = `${pending.length} pending · ${state.referrals.length - pending.length} handed over`;

  const visits = $('#visits-list');
  visits.replaceChildren();
  if (state.referrals.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-list';
    empty.textContent = 'No visits yet. Complete a local screen to start the longitudinal record.';
    visits.append(empty);
  } else {
    for (const referral of state.referrals) visits.append(makeRecord(referral, 'visit'));
  }

  const queue = $('#queue-list');
  queue.replaceChildren();
  if (pending.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-list';
    empty.textContent = 'No pending referrals. New red and yellow screens will appear here.';
    queue.append(empty);
  } else {
    for (const referral of pending) queue.append(makeRecord(referral, 'queue'));
  }

  const trend = trendFor(state.referrals);
  const summary = $('#trend-summary');
  summary.replaceChildren();
  const cards = [
    ['Recorded visits', trend.count, 'on this device'],
    ['Latest systolic', trend.latest?.systolic ?? '—', 'mmHg'],
    ['Latest diastolic', trend.latest?.diastolic ?? '—', 'mmHg'],
    ['Systolic change', trend.systolicDelta == null ? '—' : `${trend.systolicDelta > 0 ? '+' : ''}${trend.systolicDelta}`, 'vs previous visit'],
  ];
  for (const [label, value, suffix] of cards) {
    const card = document.createElement('div');
    card.className = 'trend-card';
    const small = document.createElement('small');
    small.textContent = label;
    const strong = document.createElement('strong');
    strong.textContent = value;
    const span = document.createElement('span');
    span.textContent = suffix;
    card.append(small, strong, span);
    summary.append(card);
  }
  renderDashboard();
  renderChart();
  refreshOnboarding();
}

$('#screen-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const answers = readForm();
  const result = screenMaternal(answers);
  const { referral } = recordScreening(answers, { result, patientLabel: $('#patient-label').value.trim() || 'Local patient' });
  markOnboarded();
  renderResult(referral);
  renderAll();
  showPanel('screen');
  toast(`${referral.screening.level.toUpperCase()} screen saved locally`);
});

$('#clear').addEventListener('click', () => {
  $('#screen-form').reset();
  $('#patient-label').focus();
});

document.querySelectorAll('[data-demo]').forEach((button) => button.addEventListener('click', () => {
  fillForm(demos[button.dataset.demo]);
  $('#screen-form').requestSubmit();
}));

document.querySelectorAll('[data-panel]').forEach((button) => button.addEventListener('click', () => showPanel(button.dataset.panel)));
document.querySelectorAll('[data-go]').forEach((button) => button.addEventListener('click', () => showPanel(button.dataset.go)));

$('#copy-referral').addEventListener('click', async () => {
  if (!currentReferral) return;
  await navigator.clipboard.writeText(exportReferral(currentReferral));
  toast('Referral JSON copied');
});

$('#download-referral').addEventListener('click', () => {
  if (!currentReferral) return;
  const blob = new Blob([exportReferral(currentReferral)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${currentReferral.id}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Referral downloaded');
});

$('#print-button').addEventListener('click', () => {
  if (!currentReferral) return toast('Run a screen before printing');
  window.print();
});

$('#onboard-demo').addEventListener('click', () => {
  fillForm(demos.danger);
  markOnboarded();
  $('#screen-form').requestSubmit();
});
$('#onboard-blank').addEventListener('click', () => {
  markOnboarded();
  $('#patient-label').focus();
});
$('#export-json').addEventListener('click', () => exportAll('json'));
$('#export-csv').addEventListener('click', () => exportAll('csv'));
$('#dialog-close').addEventListener('click', () => $('#record-dialog').close());
$('#record-dialog').addEventListener('click', (event) => { if (event.target === $('#record-dialog')) $('#record-dialog').close(); });
$('#reset-data').addEventListener('click', () => {
  if (!confirm('Reset all MaternalScreen data on this device?')) return;
  clearState();
  localStorage.removeItem('maternal-screen-onboarded');
  currentReferral = null;
  $('#screen-form').reset();
  $('#empty-result').hidden = false;
  $('#result-content').hidden = true;
  renderAll();
  showPanel('screen');
  toast('Local data reset');
});

window.addEventListener('online', updateNetwork);
window.addEventListener('offline', updateNetwork);
updateNetwork();
renderAll();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
