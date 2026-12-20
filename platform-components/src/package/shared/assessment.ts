import { esc, badge, lightDot, deltaHTML, openModal, toast, fmt } from './ui';
import { getRanking, getUnitProfile, getPublicity, getRiskAnalysis, getRectification, getAssessmentUnits } from './api';

const UNIT_TYPE_LABEL = { dept: '区级部门', town: '镇街', platform: '平台' };
const PERIOD_LABEL = { month: '月度', quarter: '季度', year: '年度' };
const CATEGORY_ORDER = ['合同', '执法案卷', '决策文件', '纠纷工单'];

let panelState = { unitType: 'dept', period: 'quarter', ranking: null };
let ctxRef: any = null;
let panelContainer: HTMLElement | null = null;

function rowHTML(item, isBottom) {
  const topCls = item.rank <= 3 ? ` top${item.rank}` : '';
  return `
    <div class="assess-row${isBottom ? ' is-bottom' : ''}" data-unit="${esc(item.name)}">
      <span class="ar-rank${topCls}">${item.rank}</span>
      <span class="ar-name">${esc(item.name)}</span>
      <span class="ar-score">${Number(item.score).toFixed(1)}</span>
      ${deltaHTML(item.change)}
      ${lightDot(item.light, item.lightLabel)}
    </div>
  `;
}

function renderPanelList() {
  const container = panelContainer;
  if (!container) return;
  const listEl = container.querySelector('#assessList');
  if (!listEl) return;
  const ranking = panelState.ranking;
  if (!ranking) return;

  const topRows = ranking.top.map((item) => rowHTML(item, false)).join('');
  const bottomRows = ranking.bottom.map((item) => rowHTML(item, true)).join('');
  listEl.innerHTML = `
    ${topRows}
    <div class="assess-split">末位晾晒</div>
    ${bottomRows}
  `;
  listEl.querySelectorAll('.assess-row').forEach((row) => {
    row.addEventListener('click', () => {
      if (ctxRef && typeof ctxRef.emit === 'function') ctxRef.emit('clickUnit', { unit: row.dataset.unit });
      openUnitProfile(row.dataset.unit, ctxRef);
    });
  });
}

async function refreshPanelRanking() {
  try {
    const data = await getRanking(panelState.unitType, panelState.period);
    panelState.ranking = {
      top: data.list.slice(0, 5),
      bottom: data.list.slice(-3),
      total: data.total
    };
    renderPanelList();
    if (ctxRef && typeof ctxRef.emit === 'function') {
      ctxRef.emit('changeFilter', { unitType: panelState.unitType, period: panelState.period });
    }
  } catch (error) {
    console.error(error);
    toast('榜单数据加载失败');
  }
}

export function renderAssessment(container, data, ctx) {
  ctxRef = ctx;
  panelContainer = container;
  const summary = data.assessment.defaultRanking;
  const rect = data.assessment.rectification;
  panelState = {
    unitType: 'dept',
    period: 'quarter',
    ranking: {
      top: summary.dept.top,
      bottom: summary.dept.bottom,
      total: summary.dept.total
    }
  };

  const progressPct = rect.total ? Math.round((rect.done / rect.total) * 100) : 0;

  container.innerHTML = `
    <header class="panel-head">
      <h2><i class="head-mark"></i>法治效能考评晾晒</h2>
      <span class="panel-tag warm">量化晾晒 · 刚性倒逼</span>
    </header>
    <div class="panel-body assess-body">
      <div class="assess-toolbar">
        <div class="seg" id="assessUnitType">
          <button type="button" data-type="dept" class="active">部门</button>
          <button type="button" data-type="town">镇街</button>
          <button type="button" data-type="platform">平台</button>
        </div>
        <div class="seg sm" id="assessPeriod">
          <button type="button" data-period="month">月度</button>
          <button type="button" data-period="quarter" class="active">季度</button>
          <button type="button" data-period="year">年度</button>
        </div>
      </div>
      <div class="assess-list" id="assessList"></div>
      <div class="assess-hint">点击单位查看法治档案 · 数据溯源与整改台账</div>
      <div class="assess-rectify">
        <div class="rectify-head">
          <span>法治建设复盘整改 · 销号进度</span>
          <span>${rect.done}/${rect.total}（${progressPct}%）</span>
        </div>
        <div class="progress"><i style="width:${progressPct}%"></i></div>
        <div class="rectify-actions">
          <button type="button" data-act="ranking">完整榜单</button>
          <button type="button" data-act="rectify">复盘整改</button>
          <button type="button" data-act="publicity">考核公示</button>
          <button type="button" data-act="risk">风险研判</button>
        </div>
      </div>
    </div>
  `;

  renderPanelList();

  container.querySelector('#assessUnitType').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-type]');
    if (!button) return;
    panelState.unitType = button.dataset.type;
    container.querySelectorAll('#assessUnitType button').forEach((item) => item.classList.toggle('active', item === button));
    refreshPanelRanking();
  });

  container.querySelector('#assessPeriod').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-period]');
    if (!button) return;
    panelState.period = button.dataset.period;
    container.querySelectorAll('#assessPeriod button').forEach((item) => item.classList.toggle('active', item === button));
    refreshPanelRanking();
  });

  container.querySelector('.rectify-actions').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-act]');
    if (!button) return;
    const act = button.dataset.act;
    if (ctx && typeof ctx.emit === 'function') ctx.emit('clickAction', { act });
    if (act === 'ranking') openRankingBoard(ctx);
    else if (act === 'rectify') openRectifyHub('tasks', ctx);
    else if (act === 'publicity') openRectifyHub('publicity', ctx);
    else if (act === 'risk') openRectifyHub('risk', ctx);
  });
}

/* ---------------- 单位法治档案（数据溯源） ---------------- */

export async function openUnitProfile(name, ctx) {
  try {
    const data = await getUnitProfile(name);
    ctx.platform.globalParams.setParam('selectedUnit', name);
    ctx.platform.bus.emit('unit:select', { name, source: 'assessment' });
    const u = data.unit;
    const lightText = u.light === 'green' ? '绿灯 · 优秀' : u.light === 'yellow' ? '黄灯 · 合格' : '红灯 · 不合格';

    const modal = openModal({
      title: `单位法治档案 · ${u.name}`,
      subtitle: `${u.typeLabel} · 综合得分与整改溯源（数据可查、问题可追）`,
      width: 'wide',
      html: `
        <div class="unit-profile-head">
          <div class="score-big">${Number(u.score).toFixed(1)}<small>综合得分 · 排名 ${u.rank}/${u.total}</small></div>
          <div class="profile-meta">
            <h4>${esc(u.name)} ${lightDot(u.light, lightText)} ${deltaHTML(u.change, '较上期')}</h4>
            <p>单位类型：${esc(u.typeLabel)} · 考核周期：2026年第四季度 · 主要风险：<span class="text-yellow">${esc(u.highRiskIssue || '暂无')}</span>${u.hotspot ? ` · 高发点位：${esc(u.hotspot)}` : ''}</p>
            <div class="dim-grid">
              ${u.dimensions.map((dim) => `
                <div class="dim-item">
                  <div class="dim-name"><span>${esc(dim.name)}</span><b>${Number(dim.score).toFixed(1)}</b></div>
                  <div class="dim-track"><i style="width:${Math.max(0, Math.min(100, dim.score))}%"></i></div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="detail-section">
          <h4>数据溯源 <small>点击关联记录可定位至具体合同、执法案卷、决策文件、纠纷工单</small></h4>
          <div class="trace-grid">
            ${CATEGORY_ORDER.map((category) => {
              const list = data.groupedTraces[category] || [];
              return `
                <div class="trace-card">
                  <div class="trace-title">${esc(category)}溯源 <span>${list.length} 条</span></div>
                  ${list.length ? list.map((item) => `
                    <div class="trace-item">
                      <span class="trace-no">${esc(item.record_no)}</span>${esc(item.title)}
                      ${badge(item.status)}
                      <span class="trace-issue">${esc(item.issue || '')}</span>
                      <span class="text-muted"> · ${esc(String(item.occurred_at || '').slice(0, 10))}</span>
                    </div>
                  `).join('') : '<div class="empty-state" style="padding:12px 4px">暂无该类别溯源记录</div>'}
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="detail-section">
          <h4>加扣分依据 <small>对应考核计分细则与关联业务记录</small></h4>
          ${data.records.length ? `
            <div class="detail-table-wrap">
              <table class="detail-table">
                <thead><tr><th>时间</th><th>加扣分事项</th><th>计分依据</th><th>分值</th><th>关联记录</th></tr></thead>
                <tbody>
                  ${data.records.map((item) => `
                    <tr>
                      <td class="col-muted nowrap">${esc(item.occurred_at)}</td>
                      <td>${esc(item.reason)}</td>
                      <td class="col-muted">${esc(item.basis)}</td>
                      <td class="${item.points < 0 ? 'text-red' : 'text-green'} mono nowrap">${item.points > 0 ? '+' : ''}${Number(item.points).toFixed(2)}</td>
                      <td><span class="col-no">${esc(item.related_no || '—')}</span> <span class="text-muted">${esc(item.related_title || '')}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="info-banner blue">该单位本周期暂无加扣分记录。</div>'}
        </div>

        <div class="detail-section">
          <h4>整改台账 <small>问题清单、整改进度与销号情况</small></h4>
          ${data.tasks.length ? `
            <div class="detail-table-wrap">
              <table class="detail-table">
                <thead><tr><th>类别</th><th>问题事项</th><th>整改期限</th><th>状态</th><th>销号进度</th><th>整改指引</th></tr></thead>
                <tbody>
                  ${data.tasks.map((task) => `
                    <tr>
                      <td class="nowrap">${esc(task.category)}</td>
                      <td>${esc(task.issue)}</td>
                      <td class="col-muted nowrap">${esc(task.deadline)}</td>
                      <td>${badge(task.status)}</td>
                      <td class="nowrap">
                        <div class="progress" style="width:90px;display:inline-block;vertical-align:middle"><i style="width:${task.progress}%"></i></div>
                        <span class="mono" style="margin-left:4px">${task.progress}%</span>
                      </td>
                      <td class="col-muted">${esc(task.guide)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="info-banner blue">该单位暂无整改任务，继续保持。</div>'}
        </div>
      `
    });
    modal.body.dataset.unit = u.name;
  } catch (error) {
    console.error(error);
    toast(`未找到「${name}」的单位档案`);
  }
}

/* ---------------- 完整榜单 ---------------- */

export function openRankingBoard(ctx) {
  let unitType = panelState.unitType;
  let period = panelState.period;

  const modal = openModal({
    title: '法治政府监测评价 · 完整榜单',
    subtitle: '工作成效 TOP 榜单与问题末位晾晒榜单 · 支持部门 / 镇街 / 平台及月度 / 季度 / 年度切换',
    width: 'wide',
    html: `
      <div class="toolbar-row">
        <div class="seg" id="boardUnitType">
          <button type="button" data-type="dept">区级部门</button>
          <button type="button" data-type="town">镇街</button>
          <button type="button" data-type="platform">平台</button>
        </div>
        <div class="seg sm" id="boardPeriod">
          <button type="button" data-period="month">月度</button>
          <button type="button" data-period="quarter">季度</button>
          <button type="button" data-period="year">年度</button>
        </div>
        <span class="panel-tag" id="boardPeriodLabel" style="margin-left:0"></span>
      </div>
      <div class="detail-stats" id="boardSummary"></div>
      <div class="detail-table-wrap" id="boardTableWrap" style="max-height:440px"></div>
    `
  });

  const body = modal.body;

  async function renderBoard() {
    body.querySelectorAll('#boardUnitType button').forEach((btn) => btn.classList.toggle('active', btn.dataset.type === unitType));
    body.querySelectorAll('#boardPeriod button').forEach((btn) => btn.classList.toggle('active', btn.dataset.period === period));
    const wrap = body.querySelector('#boardTableWrap');
    wrap.innerHTML = '<div class="empty-state">榜单加载中…</div>';
    try {
      const data = await getRanking(unitType, period);
      const list = data.list;
      const counts = { green: 0, yellow: 0, red: 0 };
      list.forEach((item) => { counts[item.light] += 1; });
      const bottomStart = Math.max(1, list.length - 9);

      body.querySelector('#boardPeriodLabel').textContent = `${UNIT_TYPE_LABEL[unitType]} · ${PERIOD_LABEL[period]} · ${data.periodLabel}`;
      body.querySelector('#boardSummary').innerHTML = `
        <div class="d-stat"><div class="d-label">参评单位</div><div class="d-val">${data.total}<span>家</span></div></div>
        <div class="d-stat green"><div class="d-label">绿灯 · 优秀</div><div class="d-val">${counts.green}<span>家</span></div></div>
        <div class="d-stat gold"><div class="d-label">黄灯 · 合格</div><div class="d-val">${counts.yellow}<span>家</span></div></div>
        <div class="d-stat danger"><div class="d-label">红灯 · 不合格</div><div class="d-val">${counts.red}<span>家</span></div></div>
      `;

      wrap.innerHTML = `
        <table class="detail-table">
          <thead>
            <tr><th>排名</th><th>单位</th><th>综合得分</th><th>较上期</th><th>预警灯</th><th>榜单标识</th><th>主要风险问题</th></tr>
          </thead>
          <tbody>
            ${list.map((item) => {
              const isTop = item.rank <= 10;
              const isBottom = item.rank >= bottomStart;
              const flag = isTop ? '<span class="badge badge-green">工作成效 TOP 10</span>' : isBottom ? '<span class="badge badge-red">问题末位晾晒</span>' : '<span class="badge badge-gray">达标单位</span>';
              return `
                <tr class="clickable" data-unit="${esc(item.name)}" style="${isBottom ? 'background:rgba(255,80,100,.05)' : ''}">
                  <td class="mono">${item.rank}</td>
                  <td class="nowrap">${esc(item.name)}</td>
                  <td class="mono ${item.light === 'red' ? 'text-red' : item.light === 'green' ? 'text-green' : 'text-yellow'}">${Number(item.score).toFixed(1)}</td>
                  <td>${deltaHTML(item.change)}</td>
                  <td>${lightDot(item.light, item.lightLabel)}</td>
                  <td>${flag}</td>
                  <td class="col-muted">${esc(item.highRiskIssue || '—')}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;

      wrap.querySelectorAll('tr[data-unit]').forEach((row) => {
        row.addEventListener('click', () => openUnitProfile(row.dataset.unit, ctx));
      });
    } catch (error) {
      console.error(error);
      wrap.innerHTML = '<div class="empty-state">榜单加载失败，请稍后重试</div>';
    }
  }

  body.querySelector('#boardUnitType').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-type]');
    if (!button) return;
    unitType = button.dataset.type;
    renderBoard();
  });
  body.querySelector('#boardPeriod').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-period]');
    if (!button) return;
    period = button.dataset.period;
    renderBoard();
  });

  renderBoard();
}

/* ---------------- 法治建设复盘整改 Hub ---------------- */

export async function openRectifyHub(initialTab, ctx) {
  const modal = openModal({
    title: '法治建设复盘整改',
    subtitle: '整改台账 · 数据溯源 · 考核公示 · 风险分析研判（数据可查、问题可追、整改闭环）',
    width: 'wide',
    html: `
      <div class="tabs" id="rectifyTabs">
        <button type="button" class="tab-btn" data-tab="tasks">整改台账</button>
        <button type="button" class="tab-btn" data-tab="trace">数据溯源</button>
        <button type="button" class="tab-btn" data-tab="publicity">考核公示</button>
        <button type="button" class="tab-btn" data-tab="risk">风险分析研判</button>
      </div>
      <div id="rectifyTabBody"><div class="empty-state">数据加载中…</div></div>
    `
  });

  const body = modal.body;
  const tabBody = body.querySelector('#rectifyTabBody');
  let currentTab = initialTab || 'tasks';
  let cache = null;

  try {
    const [rectification, publicity, risk, units] = await Promise.all([
      getRectification(),
      getPublicity(),
      getRiskAnalysis(),
      getAssessmentUnits()
    ]);
    cache = { rectification, publicity, risk, units };
  } catch (error) {
    console.error(error);
    tabBody.innerHTML = '<div class="empty-state">复盘整改数据加载失败</div>';
    return;
  }

  function barList(items, gold) {
    const max = Math.max(...items.map((item) => item.value), 1);
    return `
      <div class="bar-list">
        ${items.map((item) => `
          <div class="bar-row">
            <span class="nowrap" title="${esc(item.name)}" style="overflow:hidden;text-overflow:ellipsis">${esc(item.name)}</span>
            <span class="bar-track${gold ? ' gold' : ''}"><i style="width:${Math.max(6, Math.round((item.value / max) * 100))}%"></i></span>
            <span class="bar-val">${fmt(item.value)}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderTasks() {
    const tasks = cache.rectification.tasks;
    const summary = cache.rectification.summary;
    const categories = ['全部', '决策类', '执法类', '纠纷类'];
    let activeCategory = '全部';

    tabBody.innerHTML = `
      <div class="detail-stats">
        <div class="d-stat"><div class="d-label">整改任务总数</div><div class="d-val">${summary.total}<span>项</span></div></div>
        <div class="d-stat green"><div class="d-label">已销号</div><div class="d-val">${summary.done}<span>项</span></div></div>
        <div class="d-stat danger"><div class="d-label">逾期未销号</div><div class="d-val">${summary.overdue}<span>项</span></div></div>
        <div class="d-stat gold"><div class="d-label">决策类 / 执法类 / 纠纷类</div><div class="d-val" style="font-size:16px">${summary.byCategory['决策类'] || 0} / ${summary.byCategory['执法类'] || 0} / ${summary.byCategory['纠纷类'] || 0}</div></div>
      </div>
      <div class="toolbar-row">
        <div class="seg" id="taskCategorySeg">
          ${categories.map((cat) => `<button type="button" data-cat="${cat}" class="${cat === activeCategory ? 'active' : ''}">${cat}</button>`).join('')}
        </div>
        <span class="text-muted" style="font-size:10.5px">系统自动梳理逾期备案、应审未审、执法不规范、纠纷积压等问题清单</span>
      </div>
      <div class="detail-table-wrap" id="taskTableWrap" style="max-height:380px"></div>
    `;

    const tableWrap = tabBody.querySelector('#taskTableWrap');

    function renderTable() {
      const list = tasks.filter((task) => activeCategory === '全部' || task.category === activeCategory);
      if (!list.length) {
        tableWrap.innerHTML = '<div class="empty-state">暂无整改任务</div>';
        return;
      }
      tableWrap.innerHTML = `
        <table class="detail-table">
          <thead>
            <tr><th>单位</th><th>类别</th><th>问题事项</th><th>整改期限</th><th>状态</th><th>销号进度</th><th>整改指引</th></tr>
          </thead>
          <tbody>
            ${list.map((task, index) => `
              <tr class="clickable" data-task="${index}">
                <td class="nowrap">${esc(task.unit)}</td>
                <td class="nowrap">${esc(task.category)}</td>
                <td>
                  ${esc(task.issue)}
                  <div class="guide-text" hidden>整改指引：${esc(task.guide)}（已同步推送对应合规模板）</div>
                </td>
                <td class="col-muted nowrap">${esc(task.deadline)}</td>
                <td>${badge(task.status)}</td>
                <td class="nowrap">
                  <div class="progress" style="width:84px;display:inline-block;vertical-align:middle"><i style="width:${task.progress}%"></i></div>
                  <span class="mono" style="margin-left:4px">${task.progress}%</span>
                </td>
                <td><button type="button" class="tab-btn" style="padding:1px 7px;font-size:10px" data-guide-btn>查看指引</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
      tableWrap.querySelectorAll('tr[data-task]').forEach((row) => {
        row.addEventListener('click', (event) => {
          const btn = event.target.closest('[data-guide-btn]');
          if (event.target.closest('.guide-text')) return;
          if (btn) event.stopPropagation();
          const guide = row.querySelector('.guide-text');
          if (guide) guide.hidden = !guide.hidden;
        });
      });
    }

    tabBody.querySelector('#taskCategorySeg').addEventListener('click', (event) => {
      const button = event.target.closest('button[data-cat]');
      if (!button) return;
      activeCategory = button.dataset.cat;
      tabBody.querySelectorAll('#taskCategorySeg button').forEach((btn) => btn.classList.toggle('active', btn === button));
      renderTable();
    });

    renderTable();
  }

  function renderTrace() {
    const typeLabel = { dept: '区级部门', town: '镇街', platform: '平台' };
    tabBody.innerHTML = `
      <div class="toolbar-row">
        <span class="text-muted" style="font-size:11px">选择单位：</span>
        <select class="select-inline" id="traceUnitSelect">
          ${['dept', 'town', 'platform'].map((type) => `
            <optgroup label="${typeLabel[type]}">
              ${cache.units.filter((u) => u.unit_type === type).map((u) => `<option value="${esc(u.name)}" ${u.name === '龙岗街道' ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
            </optgroup>
          `).join('')}
        </select>
        <button type="button" class="tab-btn active" id="openFullProfileBtn">查看完整法治档案</button>
        <span class="text-muted" style="font-size:10.5px">点击相应单位，查看与定位具体合同、执法案卷、决策文件、纠纷工单</span>
      </div>
      <div id="traceBody"><div class="empty-state">数据加载中…</div></div>
    `;

    const select = tabBody.querySelector('#traceUnitSelect');
    const traceBody = tabBody.querySelector('#traceBody');

    async function loadUnit(name) {
      try {
        const data = await getUnitProfile(name);
        const u = data.unit;
        traceBody.innerHTML = `
          <div class="info-banner blue" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <b>${esc(u.name)}</b>
            <span>${esc(u.typeLabel)} · 综合得分 <b class="text-yellow">${Number(u.score).toFixed(1)}</b> · 排名 ${u.rank}/${u.total}</span>
            ${lightDot(u.light, u.lightLabel)}
            <span>主要风险：${esc(u.highRiskIssue || '暂无')}</span>
          </div>
          <div class="trace-grid">
            ${CATEGORY_ORDER.map((category) => {
              const list = data.groupedTraces[category] || [];
              return `
                <div class="trace-card">
                  <div class="trace-title">${esc(category)}溯源 <span>${list.length} 条</span></div>
                  ${list.length ? list.map((item) => `
                    <div class="trace-item">
                      <span class="trace-no">${esc(item.record_no)}</span>${esc(item.title)}
                      ${badge(item.status)}
                      <span class="trace-issue">${esc(item.issue || '')}</span>
                      <span class="text-muted"> · ${esc(String(item.occurred_at || '').slice(0, 10))}</span>
                    </div>
                  `).join('') : '<div class="empty-state" style="padding:12px 4px">暂无该类别溯源记录</div>'}
                </div>
              `;
            }).join('')}
          </div>
        `;
      } catch (error) {
        console.error(error);
        traceBody.innerHTML = '<div class="empty-state">该单位暂无可溯源记录</div>';
      }
    }

    select.addEventListener('change', () => loadUnit(select.value));
    tabBody.querySelector('#openFullProfileBtn').addEventListener('click', () => openUnitProfile(select.value, ctx));
    loadUnit(select.value);
  }

  function renderPublicity() {
    const rules = cache.publicity.rules;
    const records = cache.publicity.records;
    tabBody.innerHTML = `
      <div class="info-banner blue">考核公示：展示计分细则、扣分标准与加扣分依据；区司法局上传季度/年度考核通报后，通过数字工作台同步发送至各单位工作台首页。</div>
      <div class="detail-section">
        <h4>考核计分细则 <small>共 ${rules.length} 项</small></h4>
        <div class="detail-table-wrap" style="max-height:260px">
          <table class="detail-table">
            <thead><tr><th>适用对象</th><th>类别</th><th>考核事项</th><th>考核标准</th><th>扣分标准</th></tr></thead>
            <tbody>
              ${rules.map((rule) => `
                <tr>
                  <td class="nowrap">${badge(rule.unit_type, rule.unit_type === '通用' ? 'blue' : 'green')}</td>
                  <td class="nowrap">${esc(rule.category)}</td>
                  <td class="nowrap">${esc(rule.item)}</td>
                  <td class="col-muted">${esc(rule.standard)}</td>
                  <td class="col-muted">${esc(rule.deduct_standard)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
      <div class="detail-section">
        <h4>近期加扣分依据 <small>共 ${records.length} 条</small></h4>
        <div class="detail-table-wrap" style="max-height:250px">
          <table class="detail-table">
            <thead><tr><th>时间</th><th>单位</th><th>加扣分事项</th><th>类型</th><th>分值</th><th>依据</th><th>关联记录</th></tr></thead>
            <tbody>
              ${records.map((item) => `
                <tr>
                  <td class="col-muted nowrap">${esc(item.occurred_at)}</td>
                  <td class="nowrap">${esc(item.unit)}</td>
                  <td>${esc(item.reason)}</td>
                  <td>${badge(item.record_type, item.record_type === '扣分' ? 'red' : 'green')}</td>
                  <td class="mono ${item.points < 0 ? 'text-red' : 'text-green'}">${item.points > 0 ? '+' : ''}${Number(item.points).toFixed(2)}</td>
                  <td class="col-muted">${esc(item.basis)}</td>
                  <td><span class="col-no">${esc(item.related_no || '—')}</span> <span class="text-muted">${esc(item.related_title || '')}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderRisk() {
    const { issues, hotspots, briefings } = cache.risk;
    const toBars = (list) => list.map((item) => ({ name: item.name, value: item.count }));
    tabBody.innerHTML = `
      <div class="two-col">
        <div>
          <div class="detail-section" style="margin-top:0">
            <h4>高频法治问题排行</h4>
            ${barList(toBars(issues))}
          </div>
        </div>
        <div>
          <div class="detail-section" style="margin-top:0">
            <h4>事件高发点位排行</h4>
            ${barList(toBars(hotspots), true)}
          </div>
        </div>
      </div>
      <div class="detail-section">
        <h4>阶段性法治建设工作简报 <small>点击简报展开全文</small></h4>
        ${briefings.map((item, index) => `
          <div class="briefing-item${index === 0 ? ' open' : ''}">
            <div class="b-title">${esc(item.title)}<span>${esc(item.published_at)}</span></div>
            <div class="b-summary">${esc(item.summary)}</div>
            <div class="b-content">${esc(String(item.content || '').replace(/\\n/g, '\n'))}</div>
          </div>
        `).join('')}
      </div>
    `;
    tabBody.querySelectorAll('.briefing-item').forEach((item) => {
      item.addEventListener('click', () => item.classList.toggle('open'));
    });
  }

  function switchTab(tab) {
    currentTab = tab;
    body.querySelectorAll('#rectifyTabs .tab-btn').forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tab));
    if (tab === 'tasks') renderTasks();
    else if (tab === 'trace') renderTrace();
    else if (tab === 'publicity') renderPublicity();
    else renderRisk();
  }

  body.querySelector('#rectifyTabs').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-tab]');
    if (!button) return;
    switchTab(button.dataset.tab);
  });

  switchTab(currentTab);
}
