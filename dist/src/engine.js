export const DEFAULT_ANSWERS = Object.freeze({
  gestationalWeeks: null,
  systolic: null,
  diastolic: null,
  bleeding: 'none',
  fetalMovement: 'normal',
  severeHeadache: false,
  visualDisturbance: false,
  ruqPain: false,
  seizure: false,
  leakingFluid: false,
  fever: false,
  vomiting: false,
  severeAbdominalPain: false,
  facialSwelling: false,
  reducedUrine: false,
  previousPreeclampsia: false,
  diabetes: false,
  twinPregnancy: false,
});

const RED_RULES = [
  { code: 'SEIZURE', test: (a) => a.seizure, label: 'Seizure reported', detail: 'A seizure during pregnancy or postpartum is an emergency.', weight: 100 },
  { code: 'SEVERE_BP', test: (a) => a.systolic >= 160 || a.diastolic >= 110, label: 'Severe-range blood pressure', detail: 'Systolic ≥160 or diastolic ≥110 mmHg requires immediate assessment.', weight: 95 },
  { code: 'HEAVY_BLEEDING', test: (a) => a.bleeding === 'heavy', label: 'Heavy vaginal bleeding', detail: 'Heavy bleeding requires emergency obstetric assessment.', weight: 95 },
  { code: 'NEUROLOGIC', test: (a) => a.severeHeadache || a.visualDisturbance, label: 'Severe neurologic symptom', detail: 'Severe headache or visual disturbance can indicate severe pre-eclampsia.', weight: 90 },
  { code: 'RUQ_PAIN', test: (a) => a.ruqPain, label: 'Right upper abdominal pain', detail: 'RUQ or epigastric pain can accompany severe pre-eclampsia.', weight: 85 },
  { code: 'REDUCED_MOVEMENT', test: (a) => a.gestationalWeeks >= 28 && a.fetalMovement === 'reduced', label: 'Reduced fetal movement', detail: 'Reduced movement at 28 weeks or later needs same-day obstetric assessment.', weight: 90 },
  { code: 'SEVERE_PAIN_FEVER', test: (a) => a.severeAbdominalPain && a.fever, label: 'Severe pain with fever', detail: 'The combination can indicate infection or another acute abdominal emergency.', weight: 85 },
];

const YELLOW_RULES = [
  { code: 'HIGH_BP', test: (a) => (a.systolic >= 140 && a.systolic < 160) || (a.diastolic >= 90 && a.diastolic < 110), label: 'Raised blood pressure', detail: 'BP ≥140/90 mmHg needs prompt clinical review.', weight: 45 },
  { code: 'BLEEDING', test: (a) => a.bleeding === 'moderate', label: 'Vaginal bleeding', detail: 'Any bleeding in pregnancy needs same-day assessment.', weight: 50 },
  { code: 'FLUID_LEAK', test: (a) => a.leakingFluid, label: 'Possible leaking fluid', detail: 'Possible rupture of membranes requires same-day assessment.', weight: 50 },
  { code: 'MOVEMENT_UNKNOWN_GESTATION', test: (a) => a.fetalMovement === 'reduced' && a.gestationalWeeks < 28, label: 'Reduced movement before 28 weeks', detail: 'Reduced movement before 28 weeks still needs clinical review.', weight: 40 },
  { code: 'FEVER', test: (a) => a.fever, label: 'Fever reported', detail: 'Fever in pregnancy needs same-day review.', weight: 35 },
  { code: 'VOMITING', test: (a) => a.vomiting, label: 'Persistent vomiting', detail: 'Persistent vomiting can cause dehydration and needs review.', weight: 25 },
  { code: 'PREECLAMPSIA_HISTORY', test: (a) => a.previousPreeclampsia, label: 'Previous pre-eclampsia', detail: 'History increases surveillance needs.', weight: 15 },
  { code: 'DIABETES', test: (a) => a.diabetes, label: 'Diabetes in pregnancy', detail: 'Diabetes increases maternal and fetal risk.', weight: 15 },
  { code: 'TWIN_PREGNANCY', test: (a) => a.twinPregnancy, label: 'Twin pregnancy', detail: 'Multiple pregnancy needs closer surveillance.', weight: 15 },
  { code: 'SWELLING_URINE', test: (a) => a.facialSwelling || a.reducedUrine, label: 'Swelling or reduced urine', detail: 'These symptoms can accompany hypertensive disease.', weight: 20 },
];

export function normalizeAnswers(input = {}) {
  const a = { ...DEFAULT_ANSWERS };
  for (const key of Object.keys(DEFAULT_ANSWERS)) {
    if (input[key] !== undefined) a[key] = input[key];
  }
  for (const key of ['gestationalWeeks', 'systolic', 'diastolic']) {
    if (a[key] === '' || a[key] === null || a[key] === undefined) a[key] = null;
    else a[key] = Number(a[key]);
    if (a[key] !== null && !Number.isFinite(a[key])) a[key] = null;
  }
  a.gestationalWeeks = a.gestationalWeeks === null ? null : Math.max(0, Math.min(45, a.gestationalWeeks));
  a.systolic = a.systolic === null ? null : Math.max(50, Math.min(300, a.systolic));
  a.diastolic = a.diastolic === null ? null : Math.max(30, Math.min(200, a.diastolic));
  for (const key of ['severeHeadache', 'visualDisturbance', 'ruqPain', 'seizure', 'leakingFluid', 'fever', 'vomiting', 'severeAbdominalPain', 'facialSwelling', 'reducedUrine', 'previousPreeclampsia', 'diabetes', 'twinPregnancy']) {
    a[key] = Boolean(a[key]);
  }
  if (!['none', 'moderate', 'heavy'].includes(a.bleeding)) a.bleeding = 'none';
  if (!['normal', 'reduced', 'unknown'].includes(a.fetalMovement)) a.fetalMovement = 'unknown';
  return a;
}

export function screenMaternal(input) {
  const a = normalizeAnswers(input);
  const reasons = [];
  for (const rule of RED_RULES) {
    if (rule.test(a)) reasons.push({ code: rule.code, severity: 'red', label: rule.label, detail: rule.detail, weight: rule.weight });
  }
  if (reasons.length === 0) {
    for (const rule of YELLOW_RULES) {
      if (rule.test(a)) reasons.push({ code: rule.code, severity: 'yellow', label: rule.label, detail: rule.detail, weight: rule.weight });
    }
  }

  const missing = [];
  if (a.systolic === null || a.diastolic === null) missing.push('blood pressure');
  if (a.gestationalWeeks === null) missing.push('gestational age');
  if (a.gestationalWeeks >= 28 && a.fetalMovement === 'unknown') missing.push('fetal movement');

  let level = reasons.some((reason) => reason.severity === 'red') ? 'red' : reasons.length ? 'yellow' : 'green';
  if (level === 'green' && missing.length) {
    level = 'yellow';
    reasons.push({
      code: 'MISSING_CRITICAL',
      severity: 'yellow',
      label: 'Critical measurement missing',
      detail: `Complete ${missing.join(', ')} before classifying this screen as low risk.`,
      weight: 30,
    });
  }

  const score = reasons.reduce((total, reason) => total + reason.weight, 0);
  const route = level === 'red'
    ? { urgency: 'immediate', destination: 'Emergency obstetric care', action: 'Arrange immediate transport and notify the receiving facility.' }
    : level === 'yellow'
      ? { urgency: 'same-day', destination: 'Skilled birth attendant / antenatal clinic', action: 'Arrange same-day clinical assessment and document the handover.' }
      : { urgency: 'routine', destination: 'Routine antenatal care', action: 'Continue routine antenatal care and schedule the next contact.' };

  return {
    level,
    score,
    disposition: level === 'red' ? 'Emergency now' : level === 'yellow' ? 'Same-day review' : 'Routine care',
    route,
    reasons,
    missing,
    answers: a,
    summary: level === 'red'
      ? 'Emergency obstetric assessment is required now.'
      : level === 'yellow'
        ? 'Same-day clinical review is required before routine care.'
        : 'No red flags detected in the answers provided.',
  };
}

export function buildReferral(input, result = screenMaternal(input), meta = {}) {
  const referral = {
    schema: 'maternal-screen-referral/v1',
    id: meta.id || `MS-${Date.now().toString(36).toUpperCase()}`,
    createdAt: meta.createdAt || new Date().toISOString(),
    patient: {
      label: meta.patientLabel || 'Local patient',
      gestWeeks: result.answers.gestationalWeeks,
      systolic: result.answers.systolic,
      diastolic: result.answers.diastolic,
    },
    screening: {
      level: result.level,
      score: result.score,
      disposition: result.disposition,
      reasons: result.reasons,
      missing: result.missing,
    },
    answers: result.answers,
    route: result.route,
    status: meta.status || 'pending',
  };
  validateReferral(referral);
  return referral;
}

export function validateReferral(referral) {
  if (!referral || referral.schema !== 'maternal-screen-referral/v1') throw new Error('Invalid referral schema');
  if (!['red', 'yellow', 'green'].includes(referral.screening?.level)) throw new Error('Invalid screening level');
  if (!Array.isArray(referral.screening?.reasons)) throw new Error('Missing screening reasons');
  if (!referral.route?.urgency || !referral.route?.destination) throw new Error('Missing referral route');
  if (!referral.answers || typeof referral.answers !== 'object') throw new Error('Missing referral answers');
  return true;
}

export function trendFor(visits) {
  const sorted = [...visits].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const points = sorted.map((visit) => ({
    id: visit.id,
    createdAt: visit.createdAt,
    systolic: visit.answers.systolic,
    diastolic: visit.answers.diastolic,
    level: visit.screening.level,
  }));
  const latest = points.at(-1);
  const previous = points.at(-2);
  return {
    count: points.length,
    points,
    latest,
    systolicDelta: latest?.systolic != null && previous?.systolic != null ? latest.systolic - previous.systolic : null,
    diastolicDelta: latest?.diastolic != null && previous?.diastolic != null ? latest.diastolic - previous.diastolic : null,
  };
}
