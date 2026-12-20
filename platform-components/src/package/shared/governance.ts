import { esc, badge, openModal, toast } from './ui';
import { getGovernance } from './api';
import { openEventDetail } from './events';

const moduleCache = {};
const TODAY = '2026-12-20';

async function loadModule(name) {
  if (!moduleCache[name]) moduleCache[name] = await getGovernance(name);
  return moduleCache[name];
}

function toMap(list) {
  const map = {};
  (list || []).forEach((item) => { map[item.item_key] = item; });
  return map;
}

function levelClass(level) {
  return { '红色': 'red', '橙色': 'orange', '黄色': 'yellow', '蓝色': 'blue' }[level] || 'blue';
}

export function renderGovernance(container, data, ctx) {
  const gov = data.governance;
  const docStats = toMap(gov.stats.doc);
  const decisionStats = toMap(gov.stats.decision);
  const contractStats = toMap(gov.stats.contract);
  const affairStats = gov.stats.affair || [];
  const riskRank = gov.contractRiskRank || [];
  const decisionAlerts = (data.events || []).filter((item) => item.category === '行政决策');

  const docStages = [
    ['doc_make', '文件制定'],
    ['doc_record', '文件备案'],
    ['doc_public', '文件公开'],
    ['doc_clean', '文件清理']
  ];
  const decisionStages = [
    ['decision_directory', '决策事项目录制定公开'],
    ['decision_procedure', '决策事项程序'],
    ['decision_evaluation', '决策后评估']
  ];
  const contractItems = [
    ['contract_review', '合同合法性审查', ''],
    ['contract_filing', '合同备案', ''],
    ['contract_risk', '履约风险预警', 'risk']
  ];

  container.innerHTML = `
    <header class="panel-head">
      <h2><i class="head-mark"></i>依法行政决策制度管理</h2>
      <span class="panel-tag">全周期管理</span>
    </header>
    <div class="panel-body gov-body">
      <div class="gov-section">
        <div class="sec-title"><span>规范性文件管理</span><small>制定 · 备案 · 公开 · 清理</small></div>
        <div class="stage-row">
          ${docStages.map(([key, name], index) => `
            ${index ? '<span class="stage-arrow">›</span>' : ''}
            <button type="button" class="stage-btn" data-kind="doc" data-stage="${key}">
              <span class="stage-name">${name}</span>
              <span class="stage-val">${Number(docStats[key].value)}<em>${esc(docStats[key].unit)}</em></span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="gov-section">
        <div class="sec-title"><span>重大行政决策管理</span><small>目录公开 · 程序履行 · 后评估</small></div>
        <div class="stage-row">
          ${decisionStages.map(([key, name], index) => `
            ${index ? '<span class="stage-arrow">›</span>' : ''}
            <button type="button" class="stage-btn" data-kind="decision" data-stage="${key}">
              <span class="stage-name">${name}</span>
              <span class="stage-val">${Number(decisionStats[key].value)}<em>${esc(decisionStats[key].unit)}</em></span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="gov-section">
        <div class="sec-title"><span>政府合同管理</span><small>审查 · 备案 · 履约风险防控</small></div>
        <div class="contract-row">
          ${contractItems.map(([key, name, cls]) => `
            <button type="button" class="metric-btn ${cls}" data-kind="contract" data-stage="${key}">
              <span class="m-label">${name}</span>
              <span class="m-val">${Number(contractStats[key].value)}<span>${esc(contractStats[key].unit)}</span></span>
            </button>
          `).join('')}
        </div>
        ${riskRank.length ? `
          <div class="risk-mini" data-risk-rank>
            预警涉及：<b>${riskRank.slice(0, 3).map((item) => `${esc(item.name)} ${item.value}`).join('、')}</b>${riskRank.length > 3 ? ` 等 ${riskRank.length} 家单位` : ''} ›
          </div>
        ` : ''}
      </div>

      <div class="gov-section">
        <div class="sec-title"><span>其他涉法事务管理</span><small>法务事项清单 · 详情书</small></div>
        <div class="affair-grid">
          ${affairStats.map((item) => `
            <button type="button" class="affair-btn" data-affair="${esc(item.item_key)}">
              <span class="a-label">${esc(item.item_name)}</span>
              <span class="a-val">${Number(item.value)}<span>${esc(item.unit)}</span></span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="gov-alerts" id="decisionAlertTicker" title="点击查看事件调度与处置">
        <span class="alert-badge"><i class="alert-dot"></i>行政决策事件预警</span>
        <span class="alert-ticker" id="decisionTickerContent"></span>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-stage]').forEach((button) => {
    button.addEventListener('click', () => {
      const { kind, stage } = button.dataset;
      if (ctx && typeof ctx.emit === 'function') ctx.emit('clickStage', { kind, stage });
      if (kind === 'doc') openDocStage(stage);
      else if (kind === 'decision') openDecisionStage(stage);
      else openContractStage(stage);
    });
  });

  container.querySelectorAll('[data-affair]').forEach((button) => {
    button.addEventListener('click', () => {
      if (ctx && typeof ctx.emit === 'function') ctx.emit('clickAction', { action: 'affair', itemKey: button.dataset.affair });
      openAffairDirectory(ctx);
    });
  });

  const riskMini = container.querySelector('[data-risk-rank]');
  if (riskMini) riskMini.addEventListener('click', () => openContractStage('contract_risk'));

  // 行政决策事件预警滚动展示
  const tickerContent = container.querySelector('#decisionTickerContent');
  const tickerBox = container.querySelector('#decisionAlertTicker');
  let tickerIndex = 0;
  let currentAlert = decisionAlerts[0] || null;

  function paintTicker() {
    if (!tickerContent || !decisionAlerts.length) {
      if (tickerContent) tickerContent.innerHTML = '<span class="ticker-title">暂无行政决策事件预警</span>';
      return;
    }
    const item = decisionAlerts[tickerIndex % decisionAlerts.length];
    currentAlert = item;
    tickerContent.innerHTML = `
      <span class="badge badge-${levelClass(item.level)}">${esc(item.level)}</span>
      <span class="ticker-title">${esc(item.title)}</span>
      <span class="ticker-unit">· ${esc(item.unit)} · ${esc(item.status)}</span>
    `;
  }

  paintTicker();
  let tickerTimer: any = null;
  let tickerTimeout: any = null;
  if (decisionAlerts.length > 1) {
    tickerTimer = window.setInterval(() => {
      if (!tickerContent || !tickerContent.isConnected) {
        window.clearInterval(tickerTimer);
        tickerTimer = null;
        return;
      }
      tickerContent.style.opacity = '0';
      tickerTimeout = window.setTimeout(() => {
        tickerIndex += 1;
        paintTicker();
        if (tickerContent) tickerContent.style.opacity = '1';
      }, 320);
    }, 3800);
  }

  tickerBox.addEventListener('click', () => {
    if (!currentAlert) return;
    if (ctx && typeof ctx.emit === 'function') {
      ctx.emit('clickWarning', { eventNo: currentAlert.event_no, title: currentAlert.title, unit: currentAlert.unit });
    }
    openEventDetail(currentAlert, ctx);
  });

  return () => {
    if (tickerTimer) window.clearInterval(tickerTimer);
    if (tickerTimeout) window.clearTimeout(tickerTimeout);
  };
}

/* ================= 规范性文件 ================= */

async function openDocStage(stageKey) {
  const titles = {
    doc_make: ['规范性文件管理 · 文件制定', '本年度文件制定数量 · 点击目录查看各文件履行程序材料'],
    doc_record: ['规范性文件管理 · 文件备案', '现行有效文件 · 链接市人大、市政府规范性文件库'],
    doc_public: ['规范性文件管理 · 文件公开', '现行有效文件 · 链接市人大、市政府规范性文件库'],
    doc_clean: ['规范性文件管理 · 文件清理', '本年度废止失效文件及清理报告']
  };
  const modal = openModal({ title: titles[stageKey][0], subtitle: titles[stageKey][1], width: 'wide', html: '<div class="empty-state">数据加载中…</div>' });
  const body = modal.body;

  try {
    const data = await loadModule('doc');
    const stat = data.stats[stageKey];

    if (stageKey === 'doc_make') {
      renderDocDirectory();

      function renderDocDirectory() {
        body.innerHTML = `
          <div class="info-banner blue">本年度文件制定数量 <b>${stat.value}</b> 件。点击文件目录，查看各文件履行公开征求意见、公平竞争审查、合法性审查、集体讨论等程序的材料；程序缺失将自动提醒。</div>
          <div class="detail-table-wrap">
            <table class="detail-table">
              <thead><tr><th>文号</th><th>文件标题</th><th>状态</th><th>印发日期</th><th>程序进度</th></tr></thead>
              <tbody>
                ${data.docs.map((doc) => {
                  const done = doc.procedures.filter((p) => p.done).length;
                  const total = doc.procedures.length;
                  const missing = total - done;
                  return `
                    <tr class="clickable" data-doc="${doc.id}">
                      <td class="col-no">${esc(doc.doc_no)}</td>
                      <td>${esc(doc.title)}</td>
                      <td>${badge(doc.status)}</td>
                      <td class="col-muted nowrap">${esc(doc.issued_at || '—')}</td>
                      <td class="nowrap">${badge(`${done}/${total} 项`, missing ? 'yellow' : 'green')} ${missing ? '<span class="text-yellow">有材料待补充</span>' : '<span class="text-green">程序完整</span>'}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;
        body.querySelectorAll('tr[data-doc]').forEach((row) => {
          row.addEventListener('click', () => {
            const doc = data.docs.find((item) => String(item.id) === row.dataset.doc);
            if (doc) renderDocDetail(doc);
          });
        });
      }

      function renderDocDetail(doc) {
        const missing = doc.procedures.filter((p) => !p.done);
        body.innerHTML = `
          <button type="button" class="back-link" id="docBackBtn">← 返回文件目录</button>
          <div class="info-banner blue">
            <b>${esc(doc.doc_no)}</b> ${esc(doc.title)} · ${badge(doc.status)} · 印发日期 ${esc(doc.issued_at || '—')} · 施行日期 ${esc(doc.effective_at || '—')}
          </div>
          ${missing.length ? `<div class="info-banner danger">程序材料缺失：${missing.map((p) => esc(p.name)).join('、')}，已生成提醒工单推送承办单位补充上传。</div>` : ''}
          <div class="detail-section">
            <h4>文件摘要</h4>
            <div class="evidence-box">${esc(doc.summary || '暂无摘要')}</div>
          </div>
          <div class="detail-section">
            <h4>程序材料 <small>已完成 ${doc.procedures.length - missing.length}/${doc.procedures.length} 项</small></h4>
            <div class="procedure-grid">
              ${doc.procedures.map((proc) => `
                <div class="proc-card${proc.done ? '' : ' missing'}">
                  <div class="proc-name">${esc(proc.name)} ${badge(proc.done ? '已完成' : '待补充', proc.done ? 'green' : 'yellow')}</div>
                  <div class="proc-date">${esc(proc.date || '日期待补充')}</div>
                  <div class="proc-material">材料：${esc(proc.material || '—')}</div>
                  ${proc.note ? `<div class="proc-note">${esc(proc.note)}</div>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        `;
        body.querySelector('#docBackBtn').addEventListener('click', renderDocDirectory);
      }
      return;
    }

    if (stageKey === 'doc_record' || stageKey === 'doc_public') {
      const activeDocs = data.docs.filter((doc) => doc.status === '现行有效');
      const isRecord = stageKey === 'doc_record';
      body.innerHTML = `
        <div class="info-banner blue">${isRecord ? '文件备案' : '文件公开'}：现行有效行政规范性文件 <b>${stat.value}</b> 件。点击下方链接可跳转至市级规范性文件库查询。</div>
        <div class="toolbar-row">
          <a class="link-card" href="http://www.cqrd.gov.cn/" target="_blank" rel="noopener">市人大 · 重庆市法规规章规范性文件库 ↗</a>
          <a class="link-card" href="https://www.cq.gov.cn/" target="_blank" rel="noopener">市政府 · 重庆市行政规范性文件库 ↗</a>
        </div>
        <div class="detail-section">
          <h4>${isRecord ? '备案文件目录' : '公开文件目录'} <small>展示最近文件</small></h4>
          <div class="detail-table-wrap">
            <table class="detail-table">
              <thead><tr><th>文号</th><th>文件标题</th><th>状态</th><th>印发日期</th><th>${isRecord ? '备案状态' : '公开状态'}</th></tr></thead>
              <tbody>
                ${activeDocs.map((doc) => `
                  <tr>
                    <td class="col-no">${esc(doc.doc_no)}</td>
                    <td>${esc(doc.title)}</td>
                    <td>${badge(doc.status)}</td>
                    <td class="col-muted nowrap">${esc(doc.issued_at || '—')}</td>
                    <td>${badge(isRecord ? '已备案' : '已公开')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    // doc_clean
    function renderReportList() {
      body.innerHTML = `
        <div class="info-banner blue">本年度废止失效文件 <b>${stat.value}</b> 件。点击清理报告查看正文。</div>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>年度</th><th>清理报告名称</th><th>废止</th><th>失效</th><th>发布日期</th></tr></thead>
            <tbody>
              ${data.cleanupReports.map((report) => `
                <tr class="clickable" data-report="${report.id}">
                  <td class="mono">${report.year}</td>
                  <td>${esc(report.title)}</td>
                  <td class="mono text-red">${report.abolished} 件</td>
                  <td class="mono text-yellow">${report.invalidated} 件</td>
                  <td class="col-muted nowrap">${esc(report.published_at || '—')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      body.querySelectorAll('tr[data-report]').forEach((row) => {
        row.addEventListener('click', () => {
          const report = data.cleanupReports.find((item) => String(item.id) === row.dataset.report);
          if (!report) return;
          body.innerHTML = `
            <button type="button" class="back-link" id="reportBackBtn">← 返回清理报告列表</button>
            <div class="detail-stats">
              <div class="d-stat danger"><div class="d-label">废止文件</div><div class="d-val">${report.abolished}<span>件</span></div></div>
              <div class="d-stat gold"><div class="d-label">宣布失效</div><div class="d-val">${report.invalidated}<span>件</span></div></div>
              <div class="d-stat"><div class="d-label">发布日期</div><div class="d-val" style="font-size:14px">${esc(report.published_at)}</div></div>
            </div>
            <div class="detail-section">
              <h4>${esc(report.title)}</h4>
              <div class="evidence-box"><p style="margin:0 0 8px;color:#9fe4ff">${esc(report.summary)}</p><p style="margin:0">${esc(report.content)}</p></div>
            </div>
          `;
          body.querySelector('#reportBackBtn').addEventListener('click', renderReportList);
        });
      });
    }
    renderReportList();
  } catch (error) {
    console.error(error);
    body.innerHTML = '<div class="empty-state">数据加载失败，请稍后重试</div>';
  }
}

/* ================= 重大行政决策 ================= */

async function openDecisionStage(stageKey) {
  const titles = {
    decision_directory: ['重大行政决策管理 · 决策事项目录制定公开', '呈现各年度决策事项目录 · 链接区政府官网'],
    decision_procedure: ['重大行政决策管理 · 决策事项程序', '展示公众参与、专家论证、风险评估、合法性审查、集体讨论等程序材料，程序缺失自动提醒'],
    decision_evaluation: ['重大行政决策管理 · 决策后评估', '呈现决策后评估报告 · 决策实施满6个月提醒承办单位完成评估']
  };
  const modal = openModal({ title: titles[stageKey][0], subtitle: titles[stageKey][1], width: 'wide', html: '<div class="empty-state">数据加载中…</div>' });
  const body = modal.body;

  try {
    const data = await loadModule('decision');
    const stat = data.stats[stageKey];

    if (stageKey === 'decision_directory') {
      body.innerHTML = `
        <div class="info-banner blue">纳入目录的重大行政决策事项 <b>${stat.value}</b> 项（本年度）。</div>
        <div class="toolbar-row">
          <a class="link-card" href="${esc(data.officialUrl)}" target="_blank" rel="noopener">区政府官网 · 年度重大行政决策事项目录 ↗</a>
        </div>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>年度</th><th>事项编号</th><th>决策事项</th><th>领域</th><th>公开日期</th></tr></thead>
            <tbody>
              ${data.items.map((item) => `
                <tr>
                  <td class="mono">${item.year}</td>
                  <td class="col-no">${esc(item.item_no)}</td>
                  <td>${esc(item.title)}</td>
                  <td class="col-muted nowrap">${esc(item.category || '—')}</td>
                  <td class="col-muted nowrap">${esc(item.published_at || '—')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    if (stageKey === 'decision_procedure') {
      const renderTable = () => {
        body.innerHTML = `
          <div class="info-banner blue">本年度已完成重大决策程序 <b>${stat.value}</b> 项。共 ${data.items.length} 项决策事项纳入程序管理，点击事项查看五项法定程序材料履行情况。</div>
          <div class="detail-table-wrap">
            <table class="detail-table">
              <thead><tr><th>事项编号</th><th>决策事项</th><th>年度</th><th>程序完成度</th><th>缺失程序</th></tr></thead>
              <tbody>
                ${data.items.map((item) => {
                  const missing = item.procedures.filter((p) => !p.done);
                  const done = item.procedures.length - missing.length;
                  return `
                    <tr class="clickable" data-decision="${item.id}">
                      <td class="col-no">${esc(item.item_no)}</td>
                      <td>${esc(item.title)}</td>
                      <td class="mono">${item.year}</td>
                      <td class="nowrap">${badge(`${done}/${item.procedures.length} 项`, missing.length ? 'yellow' : 'green')}</td>
                      <td class="${missing.length ? 'col-warn' : 'col-muted'}">${missing.length ? missing.map((p) => esc(p.name)).join('、') : '程序完整'}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;
        body.querySelectorAll('tr[data-decision]').forEach((row) => {
          row.addEventListener('click', () => {
            const item = data.items.find((entry) => String(entry.id) === row.dataset.decision);
            if (item) renderProcedureDetail(item);
          });
        });
      };

      const renderProcedureDetail = (item) => {
        const missing = item.procedures.filter((p) => !p.done);
        body.innerHTML = `
          <button type="button" class="back-link" id="decisionBackBtn">← 返回决策事项列表</button>
          <div class="info-banner ${missing.length ? 'danger' : 'blue'}">
            <b>${esc(item.item_no)}</b> ${esc(item.title)} · ${item.year}年
            ${missing.length ? `· 程序缺失：${missing.map((p) => esc(p.name)).join('、')}，已提醒承办单位补充材料` : '· 法定程序完整'}
          </div>
          <div class="detail-section">
            <h4>五项法定程序材料 <small>完成 ${item.procedures.length - missing.length}/${item.procedures.length} 项</small></h4>
            <div class="procedure-grid">
              ${item.procedures.map((proc) => `
                <div class="proc-card${proc.done ? '' : ' missing'}">
                  <div class="proc-name">${esc(proc.name)} ${badge(proc.done ? '已完成' : '待补充', proc.done ? 'green' : 'yellow')}</div>
                  <div class="proc-date">${esc(proc.date || '日期待补充')}</div>
                  <div class="proc-material">材料：${esc(proc.material || '—')}</div>
                  ${proc.note ? `<div class="proc-note">${esc(proc.note)}</div>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        `;
        body.querySelector('#decisionBackBtn').addEventListener('click', renderTable);
      };

      renderTable();
      return;
    }

    // decision_evaluation
    const pending = data.items.filter((item) => item.eval_status !== '已完成');
    const warnings = pending.filter((item) => item.eval_due_date && item.eval_due_date <= TODAY);
    body.innerHTML = `
      ${warnings.length ? `<div class="info-banner danger">评估提醒：${warnings.map((item) => esc(item.title)).join('、')} 已达到或超过应评估日期，请提醒决策承办单位完成决策后评估。</div>` : ''}
      <div class="info-banner blue">已上传决策后评估报告 <b>${stat.value}</b> 份。决策实施满6个月后，系统自动提醒决策承办单位完成评估。</div>
      <div class="detail-table-wrap">
        <table class="detail-table">
          <thead><tr><th>决策事项</th><th>年度</th><th>应评估日期</th><th>评估状态</th><th>评估报告 / 提醒</th></tr></thead>
          <tbody>
            ${data.items.map((item) => {
              const overdue = item.eval_status !== '已完成' && item.eval_due_date && item.eval_due_date < TODAY;
              const near = item.eval_status !== '已完成' && item.eval_due_date && item.eval_due_date >= TODAY && item.eval_due_date <= '2026-12-31';
              let statusBadge = badge(item.eval_status);
              if (overdue) statusBadge = badge('评估逾期', 'red');
              else if (near) statusBadge = badge('临期提醒', 'yellow');
              return `
                <tr>
                  <td>${esc(item.title)}</td>
                  <td class="mono">${item.year}</td>
                  <td class="col-muted nowrap">${esc(item.eval_due_date || '—')}</td>
                  <td>${statusBadge}</td>
                  <td class="${item.eval_status === '已完成' ? 'text-green' : 'col-warn'}">${esc(item.eval_report || (overdue ? '已逾期未上传，请提醒承办单位' : '待上传评估报告'))}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (error) {
    console.error(error);
    body.innerHTML = '<div class="empty-state">数据加载失败，请稍后重试</div>';
  }
}

/* ================= 政府合同管理 ================= */

async function openContractStage(stageKey) {
  const titles = {
    contract_review: ['政府合同管理 · 合同合法性审查', '链接合同管理应用驾驶舱合法性审查数据'],
    contract_filing: ['政府合同管理 · 合同备案', '链接合同管理应用驾驶舱合同备案数据'],
    contract_risk: ['政府合同管理 · 合同履约风险预警', '链接合同管理应用驾驶舱履约风险防控数据']
  };
  const modal = openModal({ title: titles[stageKey][0], subtitle: titles[stageKey][1], width: 'wide', html: '<div class="empty-state">数据加载中…</div>' });
  const body = modal.body;

  try {
    const data = await loadModule('contract');
    const contracts = data.contracts;
    const stat = data.stats[stageKey];

    if (stageKey === 'contract_review') {
      const pending = contracts.filter((item) => item.review_status === '待审查').length;
      body.innerHTML = `
        <div class="detail-stats">
          <div class="d-stat"><div class="d-label">合同合法性审查数量</div><div class="d-val">${stat.value}<span>份</span></div></div>
          <div class="d-stat green"><div class="d-label">已审查</div><div class="d-val">${contracts.filter((item) => item.review_status === '已审查').length}<span>份</span></div></div>
          <div class="d-stat danger"><div class="d-label">待审查</div><div class="d-val">${pending}<span>份</span></div></div>
        </div>
        ${pending ? '<div class="info-banner danger">存在已签订但未提请合法性审查的合同，请督促承办单位补提审查。</div>' : ''}
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>合同编号</th><th>合同名称</th><th>承办部门</th><th>金额（万元）</th><th>签订日期</th><th>审查状态</th><th>审查日期</th></tr></thead>
            <tbody>
              ${contracts.map((item) => `
                <tr>
                  <td class="col-no">${esc(item.contract_no)}</td>
                  <td>${esc(item.title)}</td>
                  <td class="nowrap">${esc(item.department)}</td>
                  <td class="mono">${Number(item.amount).toFixed(1)}</td>
                  <td class="col-muted nowrap">${esc(item.sign_date)}</td>
                  <td>${badge(item.review_status)}</td>
                  <td class="col-muted nowrap">${esc(item.review_date || '—')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    if (stageKey === 'contract_filing') {
      body.innerHTML = `
        <div class="detail-stats">
          <div class="d-stat"><div class="d-label">合同备案数量</div><div class="d-val">${stat.value}<span>份</span></div></div>
          <div class="d-stat green"><div class="d-label">已备案</div><div class="d-val">${contracts.filter((item) => item.filing_status === '已备案').length}<span>份</span></div></div>
          <div class="d-stat danger"><div class="d-label">未备案 / 逾期备案</div><div class="d-val">${contracts.filter((item) => item.filing_status !== '已备案').length}<span>份</span></div></div>
        </div>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>合同编号</th><th>合同名称</th><th>承办部门</th><th>签订日期</th><th>备案状态</th><th>备案日期</th></tr></thead>
            <tbody>
              ${contracts.map((item) => `
                <tr>
                  <td class="col-no">${esc(item.contract_no)}</td>
                  <td>${esc(item.title)}</td>
                  <td class="nowrap">${esc(item.department)}</td>
                  <td class="col-muted nowrap">${esc(item.sign_date)}</td>
                  <td>${badge(item.filing_status)}</td>
                  <td class="${item.filing_status === '已备案' ? 'col-muted' : 'col-warn'} nowrap">${esc(item.filing_date || '未备案')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    // contract_risk
    const riskList = contracts.filter((item) => item.risk_level && item.risk_level !== '—');
    const maxRank = Math.max(...data.deptRiskRank.map((item) => item.value), 1);
    body.innerHTML = `
      <div class="detail-stats">
        <div class="d-stat danger"><div class="d-label">履约风险预警数量</div><div class="d-val">${stat.value}<span>条</span></div></div>
        <div class="d-stat"><div class="d-label">待处置</div><div class="d-val">${riskList.filter((item) => item.risk_status === '待处置').length}<span>条</span></div></div>
        <div class="d-stat gold"><div class="d-label">处置中</div><div class="d-val">${riskList.filter((item) => item.risk_status === '处置中').length}<span>条</span></div></div>
        <div class="d-stat green"><div class="d-label">已处置</div><div class="d-val">${riskList.filter((item) => item.risk_status === '已处置').length}<span>条</span></div></div>
      </div>
      <div class="info-banner blue">合同履约风险预警须在 5 个工作日内响应处置；超期未处置将纳入法治建设复盘整改问题清单。</div>
      <div class="two-col">
        <div class="detail-section" style="margin-top:0">
          <h4>预警部门分布排名</h4>
          <div class="bar-list">
            ${data.deptRiskRank.slice(0, 5).map((item) => `
              <div class="bar-row">
                <span class="nowrap">${esc(item.name)}</span>
                <span class="bar-track gold"><i style="width:${Math.max(10, Math.round((item.value / maxRank) * 100))}%"></i></span>
                <span class="bar-val">${item.value} 条</span>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="detail-section" style="margin-top:0">
          <h4>风险处置提示</h4>
          <div class="evidence-box">当前高风险合同 ${riskList.filter((item) => item.risk_level === '高').length} 份，逾期未响应预警 ${riskList.filter((item) => item.risk_status !== '已处置' && item.risk_deadline && item.risk_deadline < TODAY).length} 条。建议：逐条核实履约节点，督促承办部门在响应期限内反馈处置情况。</div>
        </div>
      </div>
      <div class="detail-section">
        <h4>履约风险预警清单</h4>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>合同编号</th><th>合同名称</th><th>承办部门</th><th>风险等级</th><th>处置状态</th><th>响应期限</th><th>风险说明</th></tr></thead>
            <tbody>
              ${riskList.map((item) => {
                const overdue = item.risk_status !== '已处置' && item.risk_deadline && item.risk_deadline < TODAY;
                return `
                  <tr>
                    <td class="col-no">${esc(item.contract_no)}</td>
                    <td>${esc(item.title)}</td>
                    <td class="nowrap">${esc(item.department)}</td>
                    <td>${badge(item.risk_level)}</td>
                    <td>${badge(item.risk_status)}</td>
                    <td class="nowrap ${overdue ? 'text-red' : 'col-muted'}">${esc(item.risk_deadline || '—')}${overdue ? ' <span class="badge badge-red">超期</span>' : ''}</td>
                    <td class="col-muted">${esc(item.risk_note || '')}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (error) {
    console.error(error);
    body.innerHTML = '<div class="empty-state">数据加载失败，请稍后重试</div>';
  }
}

/* ================= 其他涉法事务 ================= */

async function openAffairDirectory(ctx) {
  const modal = openModal({
    title: '其他涉法事务管理 · 法务事项目录',
    subtitle: '点击业务事项查看法务事项详情书（链接党政机关法律事务管理应用驾驶舱）',
    width: 'wide',
    html: '<div class="empty-state">数据加载中…</div>'
  });
  const body = modal.body;

  try {
    const data = await loadModule('affair');

    const renderDirectory = () => {
      body.innerHTML = `
        <div class="info-banner blue">其他涉法事务业务事项共 <b>${data.affairStats.length}</b> 类。遵循“先目录、后详情书”的查询路径，展示重大行政行为审查、矛盾纠纷化解、参加列席会议、法律咨询、信访、专项代理、法制宣传等事项数据。</div>
        <div class="trace-grid">
          ${data.affairStats.map((item) => `
            <div class="trace-card" style="cursor:pointer" data-category="${esc(item.category)}">
              <div class="trace-title">${esc(item.category)} <span>${item.value} ${esc(item.unit)} · 查看详情书 ›</span></div>
              ${item.sub_values ? `
                <div class="kv-grid" style="margin-top:4px">
                  ${Object.entries(item.sub_values).map(([key, value]) => `<div class="kv"><span>${esc(key)}</span><b class="mono">${value} 件</b></div>`).join('')}
                </div>
              ` : `<div class="col-muted" style="font-size:10.5px">本年度累计 ${item.value} ${esc(item.unit)}，点击查看具体法务事项详情书。</div>`}
            </div>
          `).join('')}
        </div>
      `;
      body.querySelectorAll('[data-category]').forEach((card) => {
        card.addEventListener('click', () => renderDetail(card.dataset.category));
      });
    };

    const renderDetail = (category) => {
      const stat = data.affairStats.find((item) => item.category === category);
      const items = data.items.filter((item) => item.category === category);
      const subValues = stat && stat.sub_values;
      body.innerHTML = `
        <button type="button" class="back-link" id="affairBackBtn">← 返回法务事项目录</button>
        <div class="info-banner blue"><b>${esc(category)}</b> · 本年度累计 <b>${stat ? stat.value : items.length} ${esc(stat ? stat.unit : '件')}</b>${subValues ? `（${Object.entries(subValues).map(([k, v]) => `${esc(k)} ${v} 件`).join('、')}）` : ''} · 以下为近期法务事项详情书</div>
        ${items.length ? items.map((item) => `
          <div class="trace-card" style="margin-bottom:8px">
            <div class="trace-title">${esc(item.title)} <span>${esc(item.item_no)} · ${esc(item.occurred_at)}</span></div>
            <div class="kv-grid">
              <div class="kv"><span>承办单位</span>${esc(item.department || '—')}</div>
              <div class="kv"><span>经办科室</span>${esc(item.handler || '—')}</div>
              <div class="kv"><span>办理状态</span>${badge(item.status)}</div>
            </div>
            <div class="guide-text">事项详情：${esc(item.detail || '暂无详情')}</div>
          </div>
        `).join('') : '<div class="empty-state">暂无该事项详情记录</div>'}
      `;
      body.querySelector('#affairBackBtn').addEventListener('click', renderDirectory);
    };

    renderDirectory();
  } catch (error) {
    console.error(error);
    body.innerHTML = '<div class="empty-state">数据加载失败，请稍后重试</div>';
  }
}
