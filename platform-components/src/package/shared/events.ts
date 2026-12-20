import { esc, badge, openModal, toast, deltaHTML } from './ui';
import { openUnitProfile } from './assessment';

const STATUS_LIST = ['全部', '待处置', '处置中', '已办结'];

function rowHTML(item) {
  const time = String(item.occurred_at || '').slice(5, 16);
  return `
    <tr data-event="${esc(item.event_no)}">
      <td class="ev-no">${esc(item.event_no)}</td>
      <td class="ev-title" title="${esc(item.title)}">${esc(item.title)}</td>
      <td>${esc(item.category)}</td>
      <td>${esc(item.unit || '—')}</td>
      <td>${badge(item.level)}</td>
      <td>${badge(item.status)}</td>
      <td class="ev-time">${esc(time)}</td>
    </tr>
  `;
}

export function renderEvents(container, data, ctx) {
  const state = { status: '全部', keyword: '', unit: '' };
  const events = data.events || [];

  container.innerHTML = `
    <header class="panel-head">
      <h2><i class="head-mark"></i>事件列表</h2>
      <span class="panel-tag" id="eventCountTag">--</span>
    </header>
    <div class="panel-body events-body">
      <div class="events-toolbar">
        <div class="seg" id="eventStatusSeg">
          ${STATUS_LIST.map((status) => `<button type="button" data-status="${status}" class="${status === '全部' ? 'active' : ''}">${status}</button>`).join('')}
        </div>
        <div class="search-box">
          <input id="eventSearch" type="text" placeholder="搜索编号 / 标题 / 单位" autocomplete="off">
          <button type="button" id="eventSearchBtn">搜索</button>
        </div>
      </div>
      <div class="linked-chip" id="linkedChip" hidden></div>
      <div class="event-table-wrap">
        <table class="event-table">
          <thead>
            <tr>
              <th>事件编号</th>
              <th>事件标题</th>
              <th>类型</th>
              <th>涉及单位</th>
              <th>等级</th>
              <th>状态</th>
              <th>时间</th>
            </tr>
          </thead>
          <tbody id="eventTbody"></tbody>
        </table>
      </div>
    </div>
  `;

  const tbody = container.querySelector('#eventTbody');
  const countTag = container.querySelector('#eventCountTag');
  const linkedChip = container.querySelector('#linkedChip');

  function renderRows() {
    const keyword = state.keyword.trim().toLowerCase();
    const filtered = events.filter((item) => {
      if (state.status !== '全部' && item.status !== state.status) return false;
      if (state.unit && item.unit !== state.unit) return false;
      if (keyword) {
        const haystack = `${item.event_no} ${item.title} ${item.unit || ''} ${item.category}`.toLowerCase();
        if (!haystack.includes(keyword)) return false;
      }
      return true;
    });

    countTag.textContent = state.unit ? `${state.unit} · ${filtered.length} 条` : `共 ${filtered.length} 条`;

    if (state.unit) {
      linkedChip.hidden = false;
      linkedChip.innerHTML = `联动筛选：<b>${esc(state.unit)}</b><button type="button" id="clearLinkedBtn">清除联动</button>`;
      linkedChip.querySelector('#clearLinkedBtn').addEventListener('click', () => {
        state.unit = '';
        ctx.platform.globalParams.removeParam('selectedUnit');
        renderRows();
      });
    } else {
      linkedChip.hidden = true;
    }

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td class="empty-cell" colspan="7">${state.unit ? `「${esc(state.unit)}」暂无相关事件，可清除联动查看全部` : '暂无符合条件的事件'}</td></tr>`;
      return;
    }
    tbody.innerHTML = filtered.map(rowHTML).join('');
  }

  container.querySelector('#eventStatusSeg').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-status]');
    if (!button) return;
    state.status = button.dataset.status;
    container.querySelectorAll('#eventStatusSeg button').forEach((item) => item.classList.toggle('active', item === button));
    renderRows();
  });

  const searchInput = container.querySelector('#eventSearch');
  const applySearch = () => {
    state.keyword = searchInput.value;
    renderRows();
  };
  searchInput.addEventListener('input', applySearch);
  container.querySelector('#eventSearchBtn').addEventListener('click', applySearch);

  tbody.addEventListener('click', (event) => {
    const row = event.target.closest('tr[data-event]');
    if (!row) return;
    const current = events.find((item) => item.event_no === row.dataset.event);
    if (current) {
      if (ctx && typeof ctx.emit === 'function') {
        ctx.emit('clickRow', { eventNo: current.event_no, title: current.title, unit: current.unit });
      }
      openEventDetail(current, ctx);
    }
  });

  // 跨组件联动：订阅 unit:select 事件（来自地图镇街点击、考评榜单点击）
  const onUnitSelect = (payload) => {
    if (!payload || !payload.name) return;
    state.unit = payload.name;
    renderRows();
  };
  ctx.platform.bus.on('unit:select', onUnitSelect);

  renderRows();

  return () => {
    if (ctx.platform.bus.off) ctx.platform.bus.off('unit:select', onUnitSelect);
  };
}

export function openEventDetail(item, ctx) {
  const timeline = item.timeline || [];
  const modal = openModal({
    title: item.title,
    subtitle: `${item.event_no} · ${item.category} · 来源：${item.source || '—'}`,
    width: 'narrow',
    html: `
      <div class="detail-stats">
        <div class="d-stat"><div class="d-label">风险等级</div><div class="d-val" style="font-size:14px">${badge(item.level)}</div></div>
        <div class="d-stat"><div class="d-label">处置状态</div><div class="d-val" style="font-size:14px">${badge(item.status)}</div></div>
        <div class="d-stat"><div class="d-label">涉及单位</div><div class="d-val" style="font-size:15px">${esc(item.unit || '—')}</div></div>
        <div class="d-stat"><div class="d-label">发生时间</div><div class="d-val" style="font-size:13px">${esc(item.occurred_at || '—')}</div></div>
      </div>
      <div class="detail-section">
        <h4>事件内容</h4>
        <div class="evidence-box">${esc(item.content || '暂无详细描述')}</div>
      </div>
      <div class="detail-section">
        <h4>调度处置进度</h4>
        ${timeline.length ? `
          <div class="timeline">
            ${timeline.map((node) => `
              <div class="tl-item">
                <div class="tl-time">${esc(node.time)}</div>
                <div class="tl-node">${esc(node.node)} ${badge(node.status === '完成' ? '已完成' : '处置中')}</div>
                <div class="tl-note">${esc(node.note)}</div>
              </div>
            `).join('')}
          </div>
        ` : '<div class="empty-state">暂无处置节点记录</div>'}
      </div>
      <div class="toolbar-row" style="margin-top:12px;margin-bottom:0">
        <button class="tab-btn active" type="button" id="pushEventBtn">推送处置提醒</button>
        <button class="tab-btn" type="button" id="viewUnitProfileBtn">查看单位法治档案</button>
      </div>
    `
  });

  modal.body.querySelector('#pushEventBtn').addEventListener('click', (event) => {
    ctx.platform.bus.emit('event:push', { eventNo: item.event_no, unit: item.unit });
    event.currentTarget.textContent = '已推送 ✓';
    event.currentTarget.disabled = true;
    toast(`已通过事件总线向「${item.unit || '相关单位'}」推送处置提醒（演示）`);
  });

  modal.body.querySelector('#viewUnitProfileBtn').addEventListener('click', () => {
    if (!item.unit) return;
    try {
      openUnitProfile(item.unit, ctx);
    } catch (error) {
      console.error(error);
      toast('未找到该单位的法治档案');
    }
  });
}
