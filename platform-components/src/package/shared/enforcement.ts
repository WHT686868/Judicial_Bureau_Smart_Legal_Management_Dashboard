import { esc, badge, openModal, toast, fmt } from './ui';
import { getEnforcement } from './api';
import { initChart, gradient, tooltipStyle, COLORS } from './charts';
import { openUnitProfileFromBridge } from './unitBridge';

const UNIT_TYPE_LABEL = { dept: '区级部门', town: '镇街', soe: '国企' };

export function renderEnforcement(container, data, ctx) {
  const enf = data.enforcement;
  const summary = enf.summary;
  const warnings = enf.warnings || [];
  const rank = (enf.normRank || []).slice(0, 5);

  container.innerHTML = `
    <header class="panel-head">
      <h2><i class="head-mark"></i>行政执法办案监督</h2>
      <span class="panel-tag">规范执法 · 闭环监督</span>
    </header>
    <div class="panel-body enf-body">
      <div class="enf-stats">
        <button type="button" class="enf-stat" data-section="personnel">
          <span class="e-label">执法人员</span>
          <span class="e-val">${fmt(summary.officers)}<span>人</span></span>
        </button>
        <button type="button" class="enf-stat" data-section="inspection">
          <span class="e-label">行政检查</span>
          <span class="e-val">${fmt(summary.inspections)}<span>户次</span></span>
        </button>
        <button type="button" class="enf-stat" data-section="punishment">
          <span class="e-label">行政处罚</span>
          <span class="e-val">${fmt(summary.filed)}<span>件</span></span>
        </button>
        <button type="button" class="enf-stat" data-section="supervision">
          <span class="e-label">执法监督</span>
          <span class="e-val">${fmt(summary.supervision)}<span>次</span></span>
        </button>
      </div>

      <div class="enf-charts">
        <div class="mini-chart-card">
          <div class="mini-chart-title">行政检查总数月度趋势</div>
          <div class="mini-chart" id="inspectionTrendChart"></div>
        </div>
        <div class="mini-chart-card">
          <div class="mini-chart-title">行政处罚案件月度趋势</div>
          <div class="mini-chart" id="punishmentTrendChart"></div>
        </div>
      </div>

      <div class="enf-bottom">
        <div class="mini-list">
          <div class="mini-list-title">月度行政检查规范率排名 <span>2026-12</span></div>
          <div id="normRankList">
            ${rank.map((item) => `
              <div class="rank-row" data-unit="${esc(item.unit)}" title="点击查看单位法治档案">
                <span class="rk${item.rank <= 3 ? ' top' : ''}">${item.rank}</span>
                <span class="rk-name">${esc(item.unit)}</span>
                <span class="rk-bar"><i style="width:${Math.max(12, Math.min(100, ((item.norm_rate - 90) / 10) * 100))}%"></i></span>
                <span class="rk-val">${Number(item.norm_rate).toFixed(1)}%</span>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="mini-list">
          <div class="mini-list-title">行政执法不规范预警 <span>共 ${warnings.length} 条</span></div>
          <div id="warningList">
            ${warnings.slice(0, 4).map((item) => {
              const dot = { '红色': 'red', '橙色': 'orange', '黄色': 'yellow', '蓝色': 'blue' }[item.level] || 'blue';
              return `
                <div class="warn-row" data-warning="${esc(item.warning_no)}">
                  <span class="w-dot ${dot}"></span>
                  <span class="w-main">
                    <span class="w-title">${esc(item.title)}</span>
                    <span class="w-sub">${esc(item.unit)} · ${esc(item.type)}</span>
                  </span>
                  <span class="w-status${item.status === '已办结' ? ' done' : ''}">${esc(item.status)}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  drawTrendCharts(container, enf.trend || []);

  container.querySelectorAll('.enf-stat').forEach((button) => {
    button.addEventListener('click', () => {
      if (ctx && typeof ctx.emit === 'function') ctx.emit('clickSection', { section: button.dataset.section });
      openEnforcementDetail(button.dataset.section, ctx);
    });
  });

  container.querySelectorAll('.rank-row').forEach((row) => {
    row.addEventListener('click', () => {
      if (ctx && typeof ctx.emit === 'function') ctx.emit('clickUnit', { unit: row.dataset.unit });
      openUnitProfileFromBridge(row.dataset.unit, ctx);
    });
  });

  container.querySelectorAll('.warn-row').forEach((row) => {
    row.addEventListener('click', () => {
      const warning = warnings.find((item) => item.warning_no === row.dataset.warning);
      if (!warning) return;
      if (ctx && typeof ctx.emit === 'function') {
        ctx.emit('clickWarning', { warningNo: warning.warning_no, title: warning.title, unit: warning.unit });
      }
      openWarningDetail(warning, ctx);
    });
  });
}

function drawTrendCharts(container, trend) {
  const months = trend.map((item) => item.month.slice(5) + '月');
  const baseOption = (name, values, colorFrom, colorTo) => ({
    tooltip: tooltipStyle({
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(61,216,255,0.06)' } },
      formatter: (params) => `${params[0].axisValue}<br/>${name}：<b>${params[0].value}</b> ${name.includes('检查') ? '户次' : '件'}`
    }),
    grid: { left: 30, right: 8, top: 16, bottom: 19 },
    xAxis: {
      type: 'category',
      data: months,
      axisLine: { lineStyle: { color: COLORS.grid } },
      axisTick: { show: false },
      axisLabel: { color: COLORS.muted, fontSize: 9 }
    },
    yAxis: { type: 'value', show: false, splitLine: { show: false } },
    series: [{
      type: 'bar',
      barWidth: '44%',
      data: values,
      itemStyle: { borderRadius: [3, 3, 0, 0], color: gradient(colorFrom, colorTo) },
      label: { show: true, position: 'top', color: '#c8e9ff', fontSize: 9, fontFamily: 'Consolas' }
    }]
  });

  const inspectEl = container.querySelector('#inspectionTrendChart');
  if (inspectEl) {
    initChart(inspectEl, baseOption('行政检查总数', trend.map((item) => item.inspection_total), '#5fe3ff', 'rgba(43,120,255,0.25)'));
  }
  const punishEl = container.querySelector('#punishmentTrendChart');
  if (punishEl) {
    initChart(punishEl, baseOption('行政处罚案件', trend.map((item) => item.punishment_cases), '#ffd166', 'rgba(255,140,50,0.22)'));
  }
}

/* ---------------- 预警详情 ---------------- */

function openWarningDetail(warning, ctx) {
  const modal = openModal({
    title: warning.title,
    subtitle: `${warning.warning_no} · ${warning.type} · ${warning.unit}`,
    width: 'narrow',
    html: `
      <div class="detail-stats">
        <div class="d-stat"><div class="d-label">预警等级</div><div class="d-val" style="font-size:14px">${badge(warning.level)}</div></div>
        <div class="d-stat"><div class="d-label">处置状态</div><div class="d-val" style="font-size:14px">${badge(warning.status)}</div></div>
        <div class="d-stat"><div class="d-label">预警类型</div><div class="d-val" style="font-size:14px">${esc(warning.type)}</div></div>
        <div class="d-stat"><div class="d-label">发生时间</div><div class="d-val" style="font-size:12.5px">${esc(warning.occurred_at)}</div></div>
      </div>
      <div class="detail-section">
        <h4>预警详情</h4>
        <div class="evidence-box">${esc(warning.detail || '暂无详细说明')}</div>
      </div>
      <div class="toolbar-row" style="margin-top:12px;margin-bottom:0">
        <button type="button" class="tab-btn active" id="warnPushBtn">推送整改提醒</button>
        <button type="button" class="tab-btn" id="warnProfileBtn">查看单位法治档案</button>
      </div>
    `
  });

  modal.body.querySelector('#warnPushBtn').addEventListener('click', (event) => {
    ctx.platform.bus.emit('warning:push', { warningNo: warning.warning_no, unit: warning.unit });
    event.currentTarget.textContent = '已推送 ✓';
    event.currentTarget.disabled = true;
    toast(`已向「${warning.unit}」推送行政执法不规范整改提醒（演示）`);
  });
  modal.body.querySelector('#warnProfileBtn').addEventListener('click', () => openUnitProfileFromBridge(warning.unit, ctx));
}

/* ---------------- 四大板块二级详情 ---------------- */

const DETAIL_TITLES = {
  personnel: ['行政执法办案监督 · 执法人员', '行政执法证件管理与行政执法人员培训'],
  inspection: ['行政执法办案监督 · 行政检查', '检查计划统筹 · 任务归并管理 · 未调用信用模型风险监测'],
  punishment: ['行政执法办案监督 · 行政处罚', '行政处罚案卷评查 · 办案数据与案卷合格率'],
  supervision: ['行政执法办案监督 · 执法监督', '行政检查频次监管 · 执法不规范监管 · 罚没收入异常监管']
};

async function openEnforcementDetail(section, ctx) {
  const meta = DETAIL_TITLES[section];
  const modal = openModal({
    title: meta[0],
    subtitle: meta[1],
    width: 'wide',
    html: '<div class="empty-state">数据加载中…</div>'
  });
  const body = modal.body;

  try {
    const data = await getEnforcement(section);
    if (section === 'personnel') renderPersonnel(body, data);
    else if (section === 'inspection') renderInspection(body, data);
    else if (section === 'punishment') renderPunishment(body, data);
    else renderSupervision(body, data, ctx);
  } catch (error) {
    console.error(error);
    body.innerHTML = '<div class="empty-state">数据加载失败，请稍后重试</div>';
  }
}

function bindTabs(container, tabs, renderTab) {
  container.innerHTML = `
    <div class="tabs">${tabs.map(([key, label], index) => `<button type="button" class="tab-btn${index === 0 ? ' active' : ''}" data-tab="${key}">${label}</button>`).join('')}</div>
    <div id="detailTabBody"></div>
  `;
  const tabBody = container.querySelector('#detailTabBody');
  container.querySelector('.tabs').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-tab]');
    if (!button) return;
    container.querySelectorAll('.tabs .tab-btn').forEach((btn) => btn.classList.toggle('active', btn === button));
    renderTab(tabBody, button.dataset.tab);
  });
  renderTab(tabBody, tabs[0][0]);
}

/* -------- 执法人员 -------- */
function renderPersonnel(body, data) {
  bindTabs(body, [['certs', '行政执法证件管理'], ['training', '行政执法人员培训']], (tabBody, tab) => {
    if (tab === 'certs') {
      const totalOfficers = data.units.reduce((sum, item) => sum + item.officers, 0);
      const validCerts = data.units.reduce((sum, item) => sum + item.valid_certs, 0);
      const expiring = data.units.reduce((sum, item) => sum + item.expiring_certs, 0);
      const expired = data.certs.filter((item) => item.status === '过期').length;
      tabBody.innerHTML = `
        <div class="detail-stats">
          <div class="d-stat"><div class="d-label">行政执法人员</div><div class="d-val">${fmt(totalOfficers)}<span>人</span></div></div>
          <div class="d-stat green"><div class="d-label">有效执法证件</div><div class="d-val">${fmt(validCerts)}<span>本</span></div></div>
          <div class="d-stat gold"><div class="d-label">临期证件</div><div class="d-val">${fmt(expiring)}<span>本</span></div></div>
          <div class="d-stat danger"><div class="d-label">过期未换证（示例）</div><div class="d-val">${expired}<span>本</span></div></div>
        </div>
        <div class="detail-section">
          <h4>各单位执法人员与证件情况</h4>
          <div class="detail-table-wrap" style="max-height:250px">
            <table class="detail-table">
              <thead><tr><th>单位</th><th>单位类型</th><th>执法人员</th><th>有效证件</th><th>临期证件</th></tr></thead>
              <tbody>
                ${data.units.map((item) => `
                  <tr>
                    <td class="nowrap">${esc(item.unit)}</td>
                    <td class="col-muted nowrap">${UNIT_TYPE_LABEL[item.unit_type] || item.unit_type}</td>
                    <td class="mono">${fmt(item.officers)} 人</td>
                    <td class="mono">${fmt(item.valid_certs)} 本</td>
                    <td class="mono ${item.expiring_certs ? 'text-yellow' : ''}">${fmt(item.expiring_certs)} 本</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="detail-section">
          <h4>执法证证件号与有效期（示例）</h4>
          <div class="detail-table-wrap" style="max-height:250px">
            <table class="detail-table">
              <thead><tr><th>执法证证件号</th><th>姓名</th><th>所属单位</th><th>证件类型</th><th>有效期至</th><th>状态</th></tr></thead>
              <tbody>
                ${data.certs.map((item) => `
                  <tr>
                    <td class="col-no">${esc(item.cert_no)}</td>
                    <td class="nowrap">${esc(item.name)}</td>
                    <td class="nowrap">${esc(item.dept)}</td>
                    <td class="col-muted nowrap">${esc(item.cert_type)}</td>
                    <td class="col-muted nowrap">${esc(item.valid_until)}</td>
                    <td>${badge(item.status)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    tabBody.innerHTML = `
      <div class="detail-stats">
        <div class="d-stat"><div class="d-label">培训总次数</div><div class="d-val">${fmt(data.training.totalTimes)}<span>次</span></div></div>
        <div class="d-stat gold"><div class="d-label">参训总人次数</div><div class="d-val">${fmt(data.training.totalAttendees)}<span>人次</span></div></div>
        <div class="d-stat"><div class="d-label">培训场次</div><div class="d-val">${data.training.sessions.length}<span>场</span></div></div>
      </div>
      <div class="detail-section">
        <h4>本年度行政执法培训开展情况</h4>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>时间</th><th>培训主题</th><th>场次</th><th>参训人次</th><th>覆盖单位</th><th>培训详情</th></tr></thead>
            <tbody>
              ${data.training.sessions.map((item) => `
                <tr>
                  <td class="col-muted nowrap">${esc(item.session_date)}</td>
                  <td class="nowrap">${esc(item.topic)}</td>
                  <td class="mono">${item.times}</td>
                  <td class="mono">${fmt(item.attendees)}</td>
                  <td class="col-muted">${esc(item.depts)}</td>
                  <td class="col-muted">${esc(item.detail)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  });
}

/* -------- 行政检查 -------- */
function renderInspection(body, data) {
  bindTabs(body, [['plans', '检查计划统筹'], ['merge', '任务归并管理'], ['credit', '未调用信用模型风险监测']], (tabBody, tab) => {
    if (tab === 'plans') {
      let active = 'town';
      const draw = () => {
        const list = data.plans.filter((item) => item.unit_type === active);
        tabBody.innerHTML = `
          <div class="toolbar-row">
            <div class="seg" id="planSeg">
              <button type="button" data-type="town" class="${active === 'town' ? 'active' : ''}">镇街年度安全生产监督检查计划</button>
              <button type="button" data-type="dept" class="${active === 'dept' ? 'active' : ''}">部门月度行政检查计划</button>
            </div>
          </div>
          <div class="detail-table-wrap">
            <table class="detail-table">
              <thead><tr><th>单位</th><th>${active === 'town' ? '年度' : '月份'}</th><th>计划名称</th><th>计划任务数</th><th>已完成</th><th>完成率</th><th>状态</th></tr></thead>
              <tbody>
                ${list.map((item) => {
                  const rate = item.plan_count ? Math.round((item.done_count / item.plan_count) * 100) : 0;
                  return `
                    <tr>
                      <td class="nowrap">${esc(item.unit)}</td>
                      <td class="mono">${active === 'town' ? `${item.year}年` : `${item.year}-${String(item.month).padStart(2, '0')}`}</td>
                      <td>${esc(item.title)}</td>
                      <td class="mono">${item.plan_count}</td>
                      <td class="mono">${item.done_count}</td>
                      <td class="mono ${rate >= 100 ? 'text-green' : 'text-yellow'}">${rate}%</td>
                      <td>${badge(item.status)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;
        tabBody.querySelector('#planSeg').addEventListener('click', (event) => {
          const button = event.target.closest('button[data-type]');
          if (!button) return;
          active = button.dataset.type;
          draw();
        });
      };
      draw();
      return;
    }

    if (tab === 'merge') {
      const totalMerged = data.merge.reduce((sum, item) => sum + item.merged_count, 0);
      const totalUnmerged = data.merge.reduce((sum, item) => sum + item.unmerged_checks, 0);
      tabBody.innerHTML = `
        <div class="detail-stats">
          <div class="d-stat"><div class="d-label">已完成任务归并数量</div><div class="d-val">${fmt(totalMerged)}<span>项</span></div></div>
          <div class="d-stat danger"><div class="d-label">未完成任务归并的检查</div><div class="d-val">${fmt(totalUnmerged)}<span>件</span></div></div>
        </div>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>单位</th><th>单位类型</th><th>任务归并数量</th><th>未完成任务归并的检查数量</th><th>归并执行情况</th></tr></thead>
            <tbody>
              ${data.merge.map((item) => `
                <tr>
                  <td class="nowrap">${esc(item.unit)}</td>
                  <td class="col-muted nowrap">${UNIT_TYPE_LABEL[item.unit_type] || item.unit_type}</td>
                  <td class="mono text-green">${item.merged_count}</td>
                  <td class="mono ${item.unmerged_checks ? 'text-red' : ''}">${item.unmerged_checks}</td>
                  <td>${item.unmerged_checks === 0 ? badge('执行良好', 'green') : badge('未执行“综合查一次”', 'yellow')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    tabBody.innerHTML = `
      <div class="info-banner danger">以下为各部门、各镇街下发的未调用信用模型的检查任务明细，共 ${data.creditMissing.length} 条，请督促执法单位在检查中调用“信用+执法”模型。</div>
      <div class="detail-table-wrap">
        <table class="detail-table">
          <thead><tr><th>任务编号</th><th>检查对象统一社会信用代码</th><th>检查对象名称</th><th>下发单位</th><th>任务日期</th><th>状态</th></tr></thead>
          <tbody>
            ${data.creditMissing.map((item) => `
              <tr>
                <td class="col-no">${esc(item.task_no)}</td>
                <td class="col-no">${esc(item.credit_code)}</td>
                <td>${esc(item.target_name)}</td>
                <td class="nowrap">${esc(item.dept)}</td>
                <td class="col-muted nowrap">${esc(item.task_date)}</td>
                <td>${badge(item.status)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  });
}

/* -------- 行政处罚 -------- */
function renderPunishment(body, data) {
  bindTabs(body, [['cases', '行政处罚办案数据'], ['review', '行政处罚案卷评查']], (tabBody, tab) => {
    if (tab === 'cases') {
      const filed = data.units.reduce((sum, item) => sum + item.filed, 0);
      const processing = data.units.reduce((sum, item) => sum + item.processing, 0);
      const closed = data.units.reduce((sum, item) => sum + item.closed, 0);
      tabBody.innerHTML = `
        <div class="detail-stats">
          <div class="d-stat"><div class="d-label">立案数量</div><div class="d-val">${fmt(filed)}<span>件</span></div></div>
          <div class="d-stat gold"><div class="d-label">办理中数量</div><div class="d-val">${fmt(processing)}<span>件</span></div></div>
          <div class="d-stat green"><div class="d-label">已办结数量</div><div class="d-val">${fmt(closed)}<span>件</span></div></div>
          <div class="d-stat"><div class="d-label">办结率</div><div class="d-val">${filed ? Math.round((closed / filed) * 100) : 0}<span>%</span></div></div>
        </div>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>单位</th><th>单位类型</th><th>立案数量</th><th>办理中数量</th><th>已办结数量</th><th>办案错误率</th><th>案卷评查合格率</th></tr></thead>
            <tbody>
              ${data.units.map((item) => `
                <tr>
                  <td class="nowrap">${esc(item.unit)}</td>
                  <td class="col-muted nowrap">${UNIT_TYPE_LABEL[item.unit_type] || item.unit_type}</td>
                  <td class="mono">${item.filed}</td>
                  <td class="mono">${item.processing}</td>
                  <td class="mono">${item.closed}</td>
                  <td class="mono ${item.case_error_rate > 1.2 ? 'text-red' : item.case_error_rate > 0.8 ? 'text-yellow' : 'text-green'}">${Number(item.case_error_rate).toFixed(1)}%</td>
                  <td class="mono ${item.case_pass_rate < 94 ? 'text-red' : item.case_pass_rate < 96 ? 'text-yellow' : 'text-green'}">${Number(item.case_pass_rate).toFixed(1)}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    tabBody.innerHTML = `
      <div class="info-banner blue">各镇街每季度行政处罚案卷合格率与各部门行政处罚案卷评查合格率；不合格案件每件次扣0.3分。</div>
      <div class="detail-table-wrap">
        <table class="detail-table">
          <thead><tr><th>单位</th><th>单位类型</th><th>一季度</th><th>二季度</th><th>三季度</th><th>四季度</th><th>年度合格率</th></tr></thead>
          <tbody>
            ${data.quarters.map((item) => `
              <tr>
                <td class="nowrap">${esc(item.unit)}</td>
                <td class="col-muted nowrap">${UNIT_TYPE_LABEL[item.unit_type] || item.unit_type}</td>
                ${[item.q1, item.q2, item.q3, item.q4].map((value) => `
                  <td class="mono ${value < 90 ? 'text-red' : value < 95 ? 'text-yellow' : 'text-green'}">${Number(value).toFixed(1)}%</td>
                `).join('')}
                <td class="mono ${item.pass_rate < 94 ? 'text-red' : item.pass_rate < 96 ? 'text-yellow' : 'text-green'}">${Number(item.pass_rate).toFixed(1)}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  });
}

/* -------- 执法监督 -------- */
function renderSupervision(body, data, ctx) {
  bindTabs(body, [
    ['frequency', '行政检查频次监管'],
    ['norm', '执法不规范监管'],
    ['penalty', '罚没收入异常监管'],
    ['rank', '季度执法规范度排名']
  ], (tabBody, tab) => {
    if (tab === 'frequency') {
      tabBody.innerHTML = `
        <div class="info-banner blue">各执法单位行政检查总数月度数据汇总、环比增长率及对同一对象检查超频次统计；点击单位行可展开月度明细。</div>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>执法单位</th><th>类型</th><th>年度检查总数</th><th>环比增长率</th><th>超频次对象数</th><th>月度明细</th></tr></thead>
            <tbody>
              ${data.frequency.map((item, index) => `
                <tr class="clickable" data-freq="${index}">
                  <td class="nowrap">${esc(item.unit)}</td>
                  <td class="col-muted nowrap">${UNIT_TYPE_LABEL[item.unit_type] || item.unit_type}</td>
                  <td class="mono">${fmt(item.total_checks)}</td>
                  <td class="mono ${item.mom_rate > 5 ? 'text-red' : item.mom_rate < 0 ? 'text-green' : ''}">${item.mom_rate > 0 ? '+' : ''}${Number(item.mom_rate).toFixed(1)}%</td>
                  <td class="mono ${item.over_freq_objects ? 'text-red' : 'text-green'}">${item.over_freq_objects}</td>
                  <td><button type="button" class="tab-btn" style="padding:1px 8px;font-size:10px">展开</button></td>
                </tr>
                <tr data-freq-detail="${index}" style="display:none">
                  <td colspan="6" style="background:rgba(8,30,58,.5)">
                    <div class="kv-grid">
                      ${item.monthly_checks.map((month) => `<div class="kv"><span>${month.month}</span>检查 ${month.total} 户次 · 超频次对象 ${month.over_freq} 个</div>`).join('')}
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      tabBody.querySelectorAll('tr[data-freq]').forEach((row) => {
        row.addEventListener('click', () => {
          const detail = tabBody.querySelector(`tr[data-freq-detail="${row.dataset.freq}"]`);
          if (!detail) return;
          const show = detail.style.display === 'none';
          detail.style.display = show ? '' : 'none';
          const btn = row.querySelector('button');
          if (btn) btn.textContent = show ? '收起' : '展开';
        });
      });
      return;
    }

    if (tab === 'norm') {
      tabBody.innerHTML = `
        <div class="info-banner blue">行政检查规范率目标值 90%，未按要求进行“扫码入企”的检查数据同步纳入监管；低于 94% 或未扫码检查较多的单位将被重点督导。</div>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>执法单位</th><th>类型</th><th>行政检查规范率</th><th>未扫码入企检查数</th><th>监管提示</th></tr></thead>
            <tbody>
              ${data.norm.map((item) => {
                const risk = item.inspect_norm_rate < 94 || item.no_scan_checks >= 6;
                return `
                  <tr>
                    <td class="nowrap">${esc(item.unit)}</td>
                    <td class="col-muted nowrap">${UNIT_TYPE_LABEL[item.unit_type] || item.unit_type}</td>
                    <td class="mono ${item.inspect_norm_rate < 94 ? 'text-red' : item.inspect_norm_rate < 96 ? 'text-yellow' : 'text-green'}">${Number(item.inspect_norm_rate).toFixed(1)}%</td>
                    <td class="mono ${item.no_scan_checks >= 6 ? 'text-red' : item.no_scan_checks > 0 ? 'text-yellow' : 'text-green'}">${item.no_scan_checks} 起</td>
                    <td>${risk ? badge('重点督导', 'red') : item.inspect_norm_rate < 96 ? badge('关注提升', 'yellow') : badge('规范良好', 'green')}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    if (tab === 'penalty') {
      tabBody.innerHTML = `
        <div class="info-banner blue">各执法单位罚没收入环比及同比增长率；环比增幅超过 30% 或异常波动的单位触发罚没收入异常监管预警。</div>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>执法单位</th><th>类型</th><th>罚没收入（万元）</th><th>环比增长率</th><th>同比增长率</th><th>异常监管提示</th></tr></thead>
            <tbody>
              ${data.penalty.map((item) => {
                const abnormal = item.penalty_mom > 30 || item.penalty_yoy > 30;
                return `
                  <tr>
                    <td class="nowrap">${esc(item.unit)}</td>
                    <td class="col-muted nowrap">${UNIT_TYPE_LABEL[item.unit_type] || item.unit_type}</td>
                    <td class="mono">${Number(item.penalty_income).toFixed(1)}</td>
                    <td class="mono ${item.penalty_mom > 30 ? 'text-red' : item.penalty_mom < 0 ? 'text-green' : ''}">${item.penalty_mom > 0 ? '+' : ''}${Number(item.penalty_mom).toFixed(1)}%</td>
                    <td class="mono ${item.penalty_yoy > 30 ? 'text-red' : item.penalty_yoy < 0 ? 'text-green' : ''}">${item.penalty_yoy > 0 ? '+' : ''}${Number(item.penalty_yoy).toFixed(1)}%</td>
                    <td>${abnormal ? badge('异常波动 · 待核查', 'red') : badge('正常', 'green')}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    // rank
    let activeType = 'dept';
    const drawRank = () => {
      const list = data.rankGroups[activeType] || [];
      tabBody.innerHTML = `
        <div class="info-banner blue">分主体排名：区级部门、镇街、国企季度执法规范度排名；对高频违规单位标红提醒督导（得分 = 行政检查规范率×60% + 案卷评查合格率×40%）。</div>
        <div class="toolbar-row">
          <div class="seg" id="rankTypeSeg">
            <button type="button" data-type="dept" class="${activeType === 'dept' ? 'active' : ''}">区级部门</button>
            <button type="button" data-type="town" class="${activeType === 'town' ? 'active' : ''}">镇街</button>
            <button type="button" data-type="soe" class="${activeType === 'soe' ? 'active' : ''}">国企</button>
          </div>
        </div>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>排名</th><th>单位</th><th>执法规范度得分</th><th>行政检查规范率</th><th>案卷评查合格率</th><th>超频次 / 未扫码</th><th>督导提示</th></tr></thead>
            <tbody>
              ${list.map((item) => `
                <tr class="clickable" data-unit="${esc(item.unit)}" style="${item.highRisk ? 'background:rgba(255,80,100,.06)' : ''}">
                  <td class="mono">${item.rank}</td>
                  <td class="${item.highRisk ? 'text-red' : ''} nowrap">${esc(item.unit)}</td>
                  <td class="mono ${item.highRisk ? 'text-red' : 'text-green'}">${Number(item.score).toFixed(1)}</td>
                  <td class="mono">${Number(item.inspect_norm_rate).toFixed(1)}%</td>
                  <td class="mono">${Number(item.case_pass_rate).toFixed(1)}%</td>
                  <td class="col-muted nowrap">${item.over_freq_objects} / ${item.no_scan_checks}</td>
                  <td>${item.highRisk ? badge('高频违规 · 重点督导', 'red') : item.rank <= 2 ? badge('示范单位', 'green') : badge('规范达标', 'blue')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      tabBody.querySelector('#rankTypeSeg').addEventListener('click', (event) => {
        const button = event.target.closest('button[data-type]');
        if (!button) return;
        activeType = button.dataset.type;
        drawRank();
      });
      tabBody.querySelectorAll('tr[data-unit]').forEach((row) => {
        row.addEventListener('click', () => openUnitProfile(row.dataset.unit, ctx));
      });
    };
    drawRank();
  });
}
