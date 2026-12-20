export async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json();
  if (!payload.success) throw new Error(payload.message || '接口返回异常');
  return payload.data;
}

export function getGovernance(moduleName) {
  return fetchJson(`/api/governance?module=${encodeURIComponent(moduleName)}`);
}

export function getDispute(section) {
  return fetchJson(`/api/dispute?section=${encodeURIComponent(section)}`);
}

export function getEnforcement(section) {
  return fetchJson(`/api/enforcement?section=${encodeURIComponent(section)}`);
}

export function getRanking(unitType, period) {
  return fetchJson(`/api/assessment/ranking?unitType=${encodeURIComponent(unitType)}&period=${encodeURIComponent(period)}`);
}

export function getUnitProfile(name) {
  return fetchJson(`/api/assessment/unit?name=${encodeURIComponent(name)}`);
}

export function getPublicity() {
  return fetchJson('/api/assessment/publicity');
}

export function getRiskAnalysis() {
  return fetchJson('/api/assessment/risk');
}

export function getRectification() {
  return fetchJson('/api/assessment/rectification');
}

export function getAssessmentUnits() {
  return fetchJson('/api/assessment/units');
}
