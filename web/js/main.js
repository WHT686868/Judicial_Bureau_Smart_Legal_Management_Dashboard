import { createPlatform } from './platform.js';
import { fetchJson } from './api.js';
import { resizeCharts } from './charts.js';
import { renderKpi } from './components/kpi.js';
import { renderGovernance } from './components/governance.js';
import { renderEnforcement } from './components/enforcement.js';
import { renderDispute } from './components/dispute.js';
import { renderAssessment } from './components/assessment.js';
import { renderEvents } from './components/events.js';
import { renderMap } from './components/mapPanel.js';

function updateClock() {
  const el = document.getElementById('clock');
  if (!el) return;
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  el.textContent = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${weekdays[now.getDay()]}`;
}

function bindResize() {
  let timer = null;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = window.setTimeout(resizeCharts, 160);
  });
}

async function boot() {
  const platform = createPlatform();
  const ctx = { platform, data: null };

  updateClock();
  window.setInterval(updateClock, 1000);
  bindResize();

  try {
    const data = await fetchJson('/api/overview');
    ctx.data = data;

    renderKpi(document.getElementById('kpiBand'), data.kpi);
    renderGovernance(document.getElementById('panelGovernance'), data, ctx);
    renderEnforcement(document.getElementById('panelEnforcement'), data, ctx);
    renderDispute(document.getElementById('panelDispute'), data, ctx);
    renderAssessment(document.getElementById('panelAssessment'), data, ctx);
    renderEvents(document.getElementById('panelEvents'), data, ctx);
    await renderMap(document.getElementById('panelMap'), data, ctx);

    // 全局参数与事件总线挂载，便于调试与二次开发（与低代码平台注入的 props 一致）
    window.__COCKPIT__ = { platform, ctx };
  } catch (error) {
    console.error('[cockpit] 初始化失败:', error);
    const banner = document.getElementById('errorBanner');
    if (banner) banner.hidden = false;
  }
}

boot();
