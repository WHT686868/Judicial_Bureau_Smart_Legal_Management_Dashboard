import { esc, badge, openModal, fmt } from './ui';
import { getDispute } from './api';
import { initChart, gradient, tooltipStyle, COLORS } from './charts';

const CIVIL_TITLES = {
  res: { key: 'res', title: '资源供需匹配', sub: '调解组织、调解人员与行专商事调解机构' },
  collect: { key: 'collect', title: '纠纷多元汇集', sub: '调解案件总量、来源结构与纠纷类型' },
  collab: { key: 'collab', title: '案件协同智办', sub: '三级治理中心、综治中心、社会矛盾多元化解平台推送情况' },
  quality: { key: 'quality', title: '质效评价运用', sub: '依法解纷调解力指数与调解组织、调解员办案质效' }
};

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

function parseExtraText(extra) {
  return String(extra || '').replace(/^占比/, '').replace(/^已办结/, '已办结 ');
}

export function renderDispute(container, data, ctx) {
  const d = data.dispute;
  const civil = d.civil;
  const admin = d.admin;
  const extra = d.extra;
  const trend = d.adminTrend || [];
  const maxReceived = Math.max(...trend.map((item) => item.received), 1);

  container.innerHTML = `
    <header class="panel-head">
      <h2><i class="head-mark"></i>矛盾纠纷多元化解</h2>
      <span class="panel-tag">多元共治 · 源头化解</span>
    </header>
    <div class="panel-body dispute-body">
      <div class="sub-label">民事纠纷调处</div>
      <div class="civil-grid">
        <button type="button" class="civil-card" data-civil="res">
          <div class="c-head"><span>资源供需匹配</span><span class="c-more">查看 ›</span></div>
          <div class="c-main"><span class="c-num">${fmt(civil.org_total.value)}</span><span class="c-label">个调解组织</span></div>
          <div class="c-sub"><span>调解员 <b>${fmt(civil.mediator_total.value)}</b> 人</span><span>行专 <b>${fmt(civil.org_industry.value)}</b></span><span>商事 <b>${fmt(civil.org_commercial.value)}</b></span></div>
        </button>
        <button type="button" class="civil-card" data-civil="collect">
          <div class="c-head"><span>纠纷多元汇集</span><span class="c-more">查看 ›</span></div>
          <div class="c-main"><span class="c-num">${fmt(civil.case_total.value)}</span><span class="c-label">件调解案件</span></div>
          <div class="c-sub"><span>人民调解 <b>${fmt(civil.case_people.value)}</b></span><span>行专 <b>${fmt(civil.case_industry.value)}</b></span></div>
        </button>
        <button type="button" class="civil-card" data-civil="collab">
          <div class="c-head"><span>案件协同智办</span><span class="c-more">查看 ›</span></div>
          <div class="c-main"><span class="c-num">${fmt(civil.platform_total.value)}</span><span class="c-label">件平台推送</span></div>
          <div class="c-sub">
            ${extra.platform.map((item) => `<span>${esc(item.name.replace('社会矛盾多元化解平台', '多元化解'))} <b>${fmt(item.value)}</b></span>`).join('')}
          </div>
        </button>
        <button type="button" class="civil-card" data-civil="quality">
          <div class="c-head"><span>质效评价运用</span><span class="c-more">查看 ›</span></div>
          <div class="c-main"><span class="c-num">${Number(civil.mediation_index.value).toFixed(1)}</span><span class="c-label">分 · 调解力指数</span></div>
          <div class="c-sub"><span>全区平均</span><span>${esc(extra.mediationTown[0] ? extra.mediationTown[0].name : '')} <b>${extra.mediationTown[0] ? Number(extra.mediationTown[0].value).toFixed(1) : '—'}</b> 居首</span></div>
        </button>
      </div>

      <div class="section-divider">行政争议化解</div>

      <div class="admin-stats">
        <button type="button" class="admin-tile" data-admin="all">
          <span class="t-label">行政复议接收案件量</span>
          <span class="t-val">${fmt(admin.admin_received.value)}<span>${esc(admin.admin_received.unit)}</span></span>
        </button>
        <button type="button" class="admin-tile" data-admin="all">
          <span class="t-label">行政复议受理案件数</span>
          <span class="t-val">${fmt(admin.admin_accepted.value)}<span>${esc(admin.admin_accepted.unit)}</span></span>
        </button>
        <button type="button" class="admin-tile danger" data-admin="all">
          <span class="t-label">行政复议纠错量</span>
          <span class="t-val">${fmt(admin.admin_corrected.value)}<span>${esc(admin.admin_corrected.unit)}</span></span>
        </button>
        <button type="button" class="admin-tile" data-admin="all">
          <span class="t-label">行政应诉案件接收</span>
          <span class="t-val">${fmt(admin.litigation_received.value)}<span>${esc(admin.litigation_received.unit)}</span></span>
        </button>
      </div>

      <div class="admin-spark" data-admin="all" title="点击查看行政争议化解详情">
        <div class="spark-head"><span>行政复议接收量月度趋势</span><b>近6个月 · 点击查看 ›</b></div>
        <div class="spark-bars">
          ${trend.map((item) => {
            const h = Math.max(5, Math.round((item.received / maxReceived) * 30) + 4);
            return `
              <div class="spark-col">
                <span class="spark-val">${item.received}</span>
                <span class="spark-bar" style="height:${h}px"></span>
                <span class="spark-month">${item.month.slice(5)}月</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
      <div class="dispute-foot">
        <span>协同联动：法院 · 检察 · 公安 · 信访 · 12345</span>
        <span>点击卡片查看二级详情 ›</span>
      </div>
    </div>
  `;

  container.querySelectorAll('.civil-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (ctx && typeof ctx.emit === 'function') ctx.emit('clickCivilCard', { key: card.dataset.civil });
      openCivilDetail(card.dataset.civil);
    });
  });
  container.querySelectorAll('[data-admin]').forEach((el) => {
    el.addEventListener('click', () => {
      if (ctx && typeof ctx.emit === 'function') ctx.emit('clickAdmin', { module: 'adminDispute' });
      openAdminDetail();
    });
  });
}

/* ---------------- 民事纠纷调处二级详情 ---------------- */

async function openCivilDetail(key) {
  const meta = CIVIL_TITLES[key];
  const modal = openModal({
    title: `民事纠纷调处 · ${meta.title}`,
    subtitle: meta.sub,
    width: 'wide',
    html: '<div class="empty-state">数据加载中…</div>'
  });
  const body = modal.body;

  try {
    const data = await getDispute('civil');
    const stats = data.stats;
    const extra = data.extra;

    if (key === 'res') {
      body.innerHTML = `
        <div class="detail-stats">
          <div class="d-stat"><div class="d-label">调解组织数</div><div class="d-val">${fmt(stats.org_total.value)}<span>个</span></div></div>
          <div class="d-stat"><div class="d-label">调解人员数</div><div class="d-val">${fmt(stats.mediator_total.value)}<span>人</span></div></div>
          <div class="d-stat gold"><div class="d-label">行专调解机构数</div><div class="d-val">${fmt(stats.org_industry.value)}<span>个</span></div></div>
          <div class="d-stat green"><div class="d-label">商事调解机构数</div><div class="d-val">${fmt(stats.org_commercial.value)}<span>个</span></div></div>
        </div>
        <div class="detail-section">
          <h4>调解组织类型构成</h4>
          ${barList(extra.org_type.map((item) => ({ name: item.name, value: item.value })))}
        </div>
        <div class="detail-section">
          <h4>资源覆盖情况</h4>
          <div class="detail-table-wrap">
            <table class="detail-table">
              <thead><tr><th>组织类型</th><th>数量（个）</th><th>覆盖领域</th></tr></thead>
              <tbody>
                ${extra.org_type.map((item) => `
                  <tr><td class="nowrap">${esc(item.name)}</td><td class="mono">${fmt(item.value)}</td><td class="col-muted">${esc(item.extra || '')}</td></tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    if (key === 'collect') {
      const maxSource = Math.max(...extra.source.map((item) => item.value), 1);
      body.innerHTML = `
        <div class="detail-stats">
          <div class="d-stat"><div class="d-label">调解案件总数</div><div class="d-val">${fmt(stats.case_total.value)}<span>件</span></div></div>
          <div class="d-stat"><div class="d-label">人民调解案件数</div><div class="d-val">${fmt(stats.case_people.value)}<span>件</span></div></div>
          <div class="d-stat gold"><div class="d-label">行专调解案件数</div><div class="d-val">${fmt(stats.case_industry.value)}<span>件</span></div></div>
        </div>
        <div class="detail-section">
          <h4>案件来源结构</h4>
          ${barList(extra.source.map((item) => ({ name: item.name, value: item.value })), true)}
          <div class="kv-grid" style="margin-top:8px">
            ${extra.source.map((item) => `<div class="kv"><span>${esc(item.name)}</span>${fmt(item.value)} 件（${esc(item.extra || '')}）</div>`).join('')}
          </div>
        </div>
        <div class="detail-section">
          <h4>纠纷类型分布</h4>
          <div class="detail-table-wrap">
            <table class="detail-table">
              <thead><tr><th>纠纷类型</th><th>调解案件数（件）</th><th>化解情况</th></tr></thead>
              <tbody>
                ${extra.civil_case.map((item) => `
                  <tr><td class="nowrap">${esc(item.name)}</td><td class="mono">${fmt(item.value)}</td><td class="text-green">${esc(item.extra || '')}</td></tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    if (key === 'collab') {
      body.innerHTML = `
        <div class="detail-stats">
          <div class="d-stat"><div class="d-label">协同平台推送案件总数</div><div class="d-val">${fmt(stats.platform_total.value)}<span>件</span></div></div>
          ${extra.platform.map((item) => `<div class="d-stat gold"><div class="d-label">${esc(item.name)}</div><div class="d-val">${fmt(item.value)}<span>件</span></div></div>`).join('')}
        </div>
        <div class="detail-section">
          <h4>平台推送与办理情况</h4>
          <div class="detail-table-wrap">
            <table class="detail-table">
              <thead><tr><th>推送平台</th><th>推送案件数（件）</th><th>办理情况</th></tr></thead>
              <tbody>
                ${extra.platform.map((item) => `
                  <tr><td class="nowrap">${esc(item.name)}</td><td class="mono">${fmt(item.value)}</td><td class="col-muted">${esc(item.extra || '')}</td></tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="info-banner blue" style="margin-top:10px">依托三级治理中心、综治中心和社会矛盾多元化解平台，实现纠纷案件统一受理、分类流转、协同办理和闭环反馈。</div>
      `;
      return;
    }

    // quality
    const towns = extra.mediation_town || [];
    body.innerHTML = `
      <div class="detail-stats">
        <div class="d-stat"><div class="d-label">依法解纷调解力指数平均数</div><div class="d-val">${Number(stats.mediation_index.value).toFixed(1)}<span>分</span></div></div>
        <div class="d-stat gold"><div class="d-label">参与排名镇街</div><div class="d-val">${towns.length}<span>个</span></div></div>
        <div class="d-stat green"><div class="d-label">指数最高镇街</div><div class="d-val" style="font-size:15px">${esc(towns[0] ? towns[0].name : '—')}</div></div>
      </div>
      <div class="two-col">
        <div class="detail-section">
          <h4>镇街依法解纷调解力指数排名</h4>
          <div class="detail-table-wrap" style="max-height:330px">
            <table class="detail-table">
              <thead><tr><th>排名</th><th>镇街</th><th>调解力指数</th><th>组织 / 人员</th></tr></thead>
              <tbody>
                ${towns.map((item, index) => `
                  <tr>
                    <td class="mono">${index + 1}</td>
                    <td class="nowrap">${esc(item.name)}</td>
                    <td class="mono ${index < 3 ? 'text-green' : ''}">${Number(item.value).toFixed(1)}</td>
                    <td class="col-muted">${esc(item.extra || '')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <div class="detail-section" style="margin-top:0">
            <h4>调委会办案数 TOP5</h4>
            ${barList(extra.mediation_org.slice(0, 5).map((item) => ({ name: item.name.replace('人民调解委员会', '调委会'), value: item.value })))}
          </div>
          <div class="detail-section">
            <h4>调解员办案数 TOP5</h4>
            <div class="detail-table-wrap">
              <table class="detail-table">
                <thead><tr><th>调解员</th><th>所属调委会</th><th>办案数</th></tr></thead>
                <tbody>
                  ${extra.mediation_person.slice(0, 5).map((item) => `
                    <tr><td class="nowrap">${esc(item.name)}</td><td class="col-muted">${esc(item.extra || '')}</td><td class="mono">${fmt(item.value)} 件</td></tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (error) {
    console.error(error);
    body.innerHTML = '<div class="empty-state">数据加载失败，请稍后重试</div>';
  }
}

/* ---------------- 行政争议化解二级详情 ---------------- */

async function openAdminDetail() {
  const modal = openModal({
    title: '行政争议化解 · 行政复议与行政应诉',
    subtitle: '行政复议接收案件量、受理案件数、纠错量与行政应诉案件接收',
    width: 'wide',
    html: '<div class="empty-state">数据加载中…</div>'
  });
  const body = modal.body;

  try {
    const data = await getDispute('admin');
    const stats = data.stats;
    body.innerHTML = `
      <div class="detail-stats">
        <div class="d-stat"><div class="d-label">行政复议接收案件量</div><div class="d-val">${fmt(stats.admin_received.value)}<span>件</span></div></div>
        <div class="d-stat gold"><div class="d-label">行政复议受理案件数</div><div class="d-val">${fmt(stats.admin_accepted.value)}<span>件</span></div></div>
        <div class="d-stat danger"><div class="d-label">行政复议纠错量</div><div class="d-val">${fmt(stats.admin_corrected.value)}<span>件</span></div></div>
        <div class="d-stat"><div class="d-label">行政应诉案件接收</div><div class="d-val">${fmt(stats.litigation_received.value)}<span>件</span></div></div>
      </div>
      <div class="detail-section">
        <h4>行政复议与应诉月度趋势</h4>
        <div class="modal-chart" id="adminTrendChart"></div>
      </div>
      <div class="detail-section">
        <h4>近期行政复议案件办理情况</h4>
        <div class="detail-table-wrap">
          <table class="detail-table">
            <thead><tr><th>案件名称</th><th>审理结果</th><th>办理状态</th><th>办结时间</th></tr></thead>
            <tbody>
              ${data.cases.map((item) => `
                <tr>
                  <td>${esc(item.title)}</td>
                  <td>${badge(item.result)}</td>
                  <td>${badge(item.status)}</td>
                  <td class="col-muted nowrap">${esc(item.date || '—')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const months = data.monthly.map((item) => item.month.slice(5) + '月');
    initChart(body.querySelector('#adminTrendChart'), {
      tooltip: tooltipStyle({ trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(61,216,255,0.06)' } } }),
      legend: { top: 0, right: 10, itemWidth: 10, itemHeight: 10, icon: 'roundRect', textStyle: { color: COLORS.muted, fontSize: 11 } },
      grid: { left: 40, right: 18, top: 34, bottom: 24 },
      xAxis: { type: 'category', data: months, axisLine: { lineStyle: { color: COLORS.grid } }, axisTick: { show: false }, axisLabel: { color: COLORS.muted, fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { color: COLORS.muted, fontSize: 10 }, splitLine: { lineStyle: { color: COLORS.grid, type: 'dashed' } } },
      series: [
        { name: '接收量', type: 'bar', barWidth: 13, data: data.monthly.map((item) => item.received), itemStyle: { color: gradient('#5fe3ff', '#2b78ff'), borderRadius: [3, 3, 0, 0] } },
        { name: '受理量', type: 'bar', barWidth: 13, data: data.monthly.map((item) => item.accepted), itemStyle: { color: gradient('#ffe08a', '#ff9d3c'), borderRadius: [3, 3, 0, 0] } },
        { name: '纠错量', type: 'line', smooth: true, symbol: 'circle', symbolSize: 5, data: data.monthly.map((item) => item.corrected), lineStyle: { color: '#ff7c85', width: 2 }, itemStyle: { color: '#ff7c85' } }
      ]
    });
  } catch (error) {
    console.error(error);
    body.innerHTML = '<div class="empty-state">数据加载失败，请稍后重试</div>';
  }
}
