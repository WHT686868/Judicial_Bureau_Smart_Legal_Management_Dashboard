import { esc, fmt } from './ui';

function formatKpiValue(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function isWarn(item) {
  if (item.target == null) return false;
  if (item.code === 'basic_repeat_issue') return Number(item.value) > Number(item.target);
  return Number(item.value) < Number(item.target);
}

export function renderKpi(container, kpi, ctx?) {
  const basicGroups = kpi.basic || [];
  const totalGroups = kpi.total || [];

  const basicHTML = basicGroups.map((group) => `
    <div class="kpi-group">
      <div class="kpi-group-title">${esc(group.group)}</div>
      <div class="kpi-items">
        ${group.items.map((item) => {
          const warn = isWarn(item);
          const targetText = item.target == null ? '' : `目标 ${item.target}${item.unit || ''}`;
          const deltaText = item.delta == null ? '' : `较上期 ${item.delta > 0 ? '+' : ''}${item.delta}${item.unit === '%' ? '个百分点' : item.unit || ''}`;
          const title = [targetText, deltaText].filter(Boolean).join('，');
          return `
            <div class="kpi-item${warn ? ' is-warn' : ''}" data-kpi-code="${esc(item.code || item.label)}" title="${esc(title)}">
              <span class="kpi-item-label">${esc(item.label)}</span>
              <span class="kpi-item-val">${formatKpiValue(item.value)}<span class="kpi-item-unit">${esc(item.unit || '')}</span></span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `).join('');

  const totalHTML = totalGroups.map((group) => `
    <div class="kpi-group">
      <div class="kpi-group-title">${esc(group.group)}</div>
      <div class="kpi-items">
        ${group.items.map((item) => {
          const deltaText = item.delta == null ? '' : `较上期 ${item.delta > 0 ? '+' : ''}${item.delta}${item.unit === '%' ? '%' : item.unit || ''}`;
          return `
            <div class="kpi-item-total" data-kpi-code="${esc(item.code || item.label)}" title="${esc(deltaText)}">
              <span class="t-label">${esc(item.label)}</span>
              <span class="t-val">${fmt(item.value)}<span class="t-unit">${esc(item.unit || '')}</span></span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `).join('');

  container.innerHTML = `
    <header class="panel-head">
      <h2><i class="head-mark"></i>全区法治核心KPI指标</h2>
      <span class="panel-tag">数据实时更新 · 2026-12-20</span>
    </header>
    <div class="panel-body">
      <div class="kpi-body">
        <div class="kpi-half kpi-basic">
          <div class="kpi-half-label">基础质效指标</div>
          <div class="kpi-groups">${basicHTML}</div>
        </div>
        <div class="kpi-divider"></div>
        <div class="kpi-half kpi-total">
          <div class="kpi-half-label">业务总量指标</div>
          <div class="kpi-groups">${totalHTML}</div>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-kpi-code]').forEach((el) => {
    el.addEventListener('click', () => {
      if (ctx && typeof ctx.emit === 'function') {
        ctx.emit('clickMetric', { code: el.dataset.kpiCode });
      }
    });
  });
}
