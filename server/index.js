const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { getDb, ROOT } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const WEB_DIR = path.join(ROOT, 'web');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

const LIGHT_LABEL = { green: '优秀', yellow: '合格', red: '不合格' };

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function parseJson(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function round1(value) {
  return Math.round(Number(value) * 10) / 10;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lightOf(score) {
  if (score >= 90) return 'green';
  if (score >= 80) return 'yellow';
  return 'red';
}

/* ---------------- 考评排名计算 ---------------- */

function periodOffset(period, index) {
  if (period === 'month') return ((index % 5) - 2) * 0.5;
  if (period === 'year') return ((index % 3) - 1) * 0.3;
  return 0;
}

function buildRanking(unitType, period) {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM assessment_unit WHERE unit_type = ? ORDER BY id').all(unitType);
  const scored = rows.map((row, index) => {
    const score = round1(clamp(row.base_score + periodOffset(period, index), 60, 100));
    let change = row.change_base;
    if (period === 'month') change += ((index % 3) - 1) * 0.2;
    if (period === 'year') change *= 0.6;
    change = round1(change);
    return {
      id: row.id,
      name: row.name,
      unitType: row.unit_type,
      score,
      change,
      light: lightOf(score),
      lightLabel: LIGHT_LABEL[lightOf(score)],
      highRiskIssue: row.high_risk_issue,
      hotspot: row.hotspot,
      lon: row.lon,
      lat: row.lat,
      labelShow: Boolean(row.label_show)
    };
  });
  scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'zh-CN'));
  scored.forEach((item, index) => {
    item.rank = index + 1;
  });
  return {
    unitType,
    period,
    periodLabel: period === 'month' ? '2026-12' : period === 'year' ? '2026年度' : '2026年第四季度',
    total: scored.length,
    list: scored
  };
}

function dimensionsOf(unit, score) {
  const id = unit.id || 1;
  return [
    { name: '制度管理', score: round1(clamp(score + (((id % 5) - 2) * 0.6), 55, 100)) },
    { name: '行政执法', score: round1(clamp(score + ((((id + 1) % 5) - 2) * 0.7), 55, 100)) },
    { name: '纠纷化解', score: round1(clamp(score + ((((id + 2) % 5) - 2) * 0.8), 55, 100)) },
    { name: '综合评价', score: round1(clamp(score + ((((id + 3) % 5) - 2) * 0.5), 55, 100)) }
  ];
}

/* ---------------- 总览接口 ---------------- */

function getOverview() {
  const db = getDb();
  const kpiRows = db.prepare('SELECT * FROM kpi_metric ORDER BY sort_order').all();
  const groupBy = (scope) => {
    const groups = [];
    const map = new Map();
    kpiRows.filter((row) => row.scope === scope).forEach((row) => {
      if (!map.has(row.group_name)) {
        const group = { group: row.group_name, items: [] };
        map.set(row.group_name, group);
        groups.push(group);
      }
      map.get(row.group_name).items.push(row);
    });
    return groups;
  };

  const governanceStats = db.prepare('SELECT * FROM gov_module_stat ORDER BY module, sort_order').all();
  const gov = {};
  governanceStats.forEach((row) => {
    if (!gov[row.module]) gov[row.module] = [];
    gov[row.module].push({ ...row, sub_values: parseJson(row.sub_values, null) });
  });

  const contracts = db.prepare('SELECT * FROM contract_record').all();
  const riskMap = new Map();
  contracts.forEach((item) => {
    if (item.risk_level && item.risk_level !== '—') {
      riskMap.set(item.department, (riskMap.get(item.department) || 0) + 1);
    }
  });
  const contractRiskRank = [...riskMap.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const disputeStat = db.prepare('SELECT * FROM dispute_stat ORDER BY sort_order').all();
  const civil = {};
  const admin = {};
  disputeStat.forEach((row) => {
    if (row.section === 'civil') civil[row.item_key] = row;
    else admin[row.item_key] = row;
  });
  const extras = db.prepare('SELECT * FROM dispute_extra ORDER BY group_key, sort_order').all();
  const extraGroups = {};
  extras.forEach((row) => {
    if (!extraGroups[row.group_key]) extraGroups[row.group_key] = [];
    extraGroups[row.group_key].push({ name: row.name, value: row.value, extra: row.extra });
  });
  const adminTrend = (extraGroups.admin_month || []).map((item) => {
    const extra = parseJson(item.extra, {});
    return {
      month: item.name,
      received: item.value,
      accepted: extra.accepted,
      corrected: extra.corrected,
      litigation: extra.litigation
    };
  });

  const trend = db.prepare('SELECT * FROM enforcement_trend ORDER BY month').all();
  const normRank = db.prepare('SELECT * FROM inspection_rank ORDER BY rank LIMIT 6').all();
  const warnings = db.prepare('SELECT * FROM enforcement_warning ORDER BY occurred_at DESC LIMIT 5').all();
  const unitStats = db.prepare('SELECT * FROM enforcement_unit_stat').all();
  const enforcementSummary = {
    officers: unitStats.reduce((sum, item) => sum + item.officers, 0),
    inspections: trend.reduce((sum, item) => sum + item.inspection_total, 0),
    filed: trend.reduce((sum, item) => sum + item.punishment_cases, 0),
    supervision: db.prepare("SELECT COUNT(*) AS count FROM enforcement_warning WHERE status != '已办结'").get().count + 41
  };

  const deptRanking = buildRanking('dept', 'quarter');
  const townRanking = buildRanking('town', 'quarter');
  const platformRanking = buildRanking('platform', 'quarter');
  const tasks = db.prepare('SELECT * FROM rectification_task').all();
  const doneTasks = tasks.filter((item) => item.status === '已销号').length;
  const avgProgress = tasks.length
    ? Math.round(tasks.reduce((sum, item) => sum + item.progress, 0) / tasks.length)
    : 0;

  const towns = townRanking.list.map((item) => ({
    name: item.name,
    score: item.score,
    light: item.light,
    lightLabel: item.lightLabel,
    lon: item.lon,
    lat: item.lat,
    labelShow: item.labelShow,
    highRiskIssue: item.highRiskIssue,
    rank: item.rank,
    change: item.change
  }));

  const events = db.prepare('SELECT * FROM event_item ORDER BY occurred_at DESC LIMIT 30').all()
    .map((row) => ({ ...row, timeline: parseJson(row.timeline, []) }));

  return {
    generatedAt: new Date().toISOString(),
    kpi: { basic: groupBy('basic'), total: groupBy('total') },
    governance: {
      stats: gov,
      contractRiskRank
    },
    dispute: {
      civil,
      admin,
      extra: {
        source: extraGroups.source || [],
        platform: extraGroups.platform || [],
        orgType: extraGroups.org_type || [],
        mediationTown: extraGroups.mediation_town || [],
        mediationOrg: extraGroups.mediation_org || [],
        mediationPerson: extraGroups.mediation_person || [],
        civilCase: extraGroups.civil_case || []
      },
      adminTrend
    },
    enforcement: {
      summary: enforcementSummary,
      trend,
      normRank,
      warnings,
      unitCount: unitStats.length
    },
    assessment: {
      counts: {
        dept: deptRanking.total,
        town: townRanking.total,
        platform: platformRanking.total
      },
      defaultRanking: {
        dept: { top: deptRanking.list.slice(0, 5), bottom: deptRanking.list.slice(-3), total: deptRanking.total },
        town: { top: townRanking.list.slice(0, 5), bottom: townRanking.list.slice(-3), total: townRanking.total },
        platform: { top: platformRanking.list.slice(0, 5), bottom: platformRanking.list.slice(-2), total: platformRanking.total }
      },
      rectification: {
        total: tasks.length,
        done: doneTasks,
        avgProgress
      }
    },
    map: { towns },
    events
  };
}

/* ---------------- 左上：依法行政决策制度管理 ---------------- */

function getGovernance(moduleName) {
  const db = getDb();
  const stats = {};
  db.prepare('SELECT * FROM gov_module_stat WHERE module = ? ORDER BY sort_order').all(moduleName).forEach((row) => {
    stats[row.item_key] = { ...row, sub_values: parseJson(row.sub_values, null) };
  });

  if (moduleName === 'doc') {
    const docs = db.prepare('SELECT * FROM policy_doc ORDER BY year DESC, issued_at DESC').all()
      .map((row) => ({ ...row, procedures: parseJson(row.procedures, []) }));
    const cleanupReports = db.prepare('SELECT * FROM cleanup_report ORDER BY year DESC').all();
    return { stats, docs, cleanupReports };
  }

  if (moduleName === 'decision') {
    const items = db.prepare('SELECT * FROM decision_item ORDER BY year DESC, id').all()
      .map((row) => ({ ...row, procedures: parseJson(row.procedures, []) }));
    return { stats, items, officialUrl: 'https://www.dazu.gov.cn/' };
  }

  if (moduleName === 'contract') {
    const contracts = db.prepare('SELECT * FROM contract_record ORDER BY sign_date DESC').all();
    const riskMap = new Map();
    contracts.forEach((item) => {
      if (item.risk_level && item.risk_level !== '—') {
        riskMap.set(item.department, (riskMap.get(item.department) || 0) + 1);
      }
    });
    const deptRiskRank = [...riskMap.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    return { stats, contracts, deptRiskRank };
  }

  if (moduleName === 'affair') {
    const affairStats = db.prepare('SELECT * FROM legal_affair_stat ORDER BY sort_order').all()
      .map((row) => ({ ...row, sub_values: parseJson(row.sub_values, null) }));
    const items = db.prepare('SELECT * FROM legal_affair_item ORDER BY occurred_at DESC').all();
    return { stats, affairStats, items };
  }

  return null;
}

/* ---------------- 右上：矛盾纠纷多元化解 ---------------- */

function getDispute(section) {
  const db = getDb();
  const stats = db.prepare('SELECT * FROM dispute_stat WHERE section = ? ORDER BY sort_order').all(section);
  const statMap = {};
  stats.forEach((row) => { statMap[row.item_key] = row; });

  if (section === 'civil') {
    const groups = ['source', 'platform', 'org_type', 'mediation_town', 'mediation_org', 'mediation_person', 'civil_case'];
    const extra = {};
    groups.forEach((key) => {
      extra[key] = db.prepare('SELECT name, value, extra FROM dispute_extra WHERE group_key = ? ORDER BY sort_order').all(key);
    });
    return { stats: statMap, extra };
  }

  if (section === 'admin') {
    const monthly = db.prepare("SELECT name, value, extra FROM dispute_extra WHERE group_key = 'admin_month' ORDER BY sort_order").all()
      .map((row) => {
        const extra = parseJson(row.extra, {});
        return {
          month: row.name,
          received: row.value,
          accepted: extra.accepted,
          corrected: extra.corrected,
          litigation: extra.litigation
        };
      });
    const cases = db.prepare("SELECT name, extra FROM dispute_extra WHERE group_key = 'admin_case' ORDER BY sort_order").all()
      .map((row) => ({ title: row.name, ...parseJson(row.extra, {}) }));
    return { stats: statMap, monthly, cases };
  }

  return null;
}

/* ---------------- 左下：行政执法办案监督 ---------------- */

function getEnforcement(section) {
  const db = getDb();
  const units = db.prepare('SELECT * FROM enforcement_unit_stat ORDER BY id').all()
    .map((row) => ({ ...row, monthly_checks: parseJson(row.monthly_checks, []) }));

  if (section === 'personnel') {
    const certs = db.prepare('SELECT * FROM enforcer_cert ORDER BY id').all();
    const sessions = db.prepare('SELECT * FROM training_session ORDER BY session_date DESC').all();
    return {
      units: units.map((item) => ({
        unit: item.unit,
        unit_type: item.unit_type,
        officers: item.officers,
        valid_certs: item.valid_certs,
        expiring_certs: item.expiring_certs
      })),
      certs,
      training: {
        sessions,
        totalTimes: sessions.reduce((sum, item) => sum + item.times, 0),
        totalAttendees: sessions.reduce((sum, item) => sum + item.attendees, 0)
      }
    };
  }

  if (section === 'inspection') {
    const plans = db.prepare('SELECT * FROM inspection_plan ORDER BY unit_type DESC, id').all();
    const merge = units.map((item) => ({
      unit: item.unit,
      unit_type: item.unit_type,
      merged_count: item.merged_count,
      unmerged_checks: item.unmerged_checks
    }));
    const creditMissing = db.prepare('SELECT * FROM credit_missing_task ORDER BY task_date DESC, task_no').all();
    return { plans, merge, creditMissing };
  }

  if (section === 'punishment') {
    const punishUnits = units.map((item) => ({
      unit: item.unit,
      unit_type: item.unit_type,
      filed: item.filed,
      processing: item.processing,
      closed: item.closed,
      case_error_rate: item.case_error_rate,
      case_pass_rate: item.case_pass_rate
    }));
    const quarters = units.map((item) => {
      const base = item.case_pass_rate;
      const delta = (item.id % 3) * 1.2;
      const q = [base - delta - 1.4, base - delta, base - 0.6, base].map((v) => round1(clamp(v, 68, 100)));
      return {
        unit: item.unit,
        unit_type: item.unit_type,
        q1: q[0],
        q2: q[1],
        q3: q[2],
        q4: q[3],
        pass_rate: base
      };
    });
    return { units: punishUnits, quarters };
  }

  if (section === 'supervision') {
    const frequency = units.map((item) => ({
      unit: item.unit,
      unit_type: item.unit_type,
      total_checks: item.inspections,
      mom_rate: round1(((item.id % 7) - 2) * 1.8),
      over_freq_objects: item.over_freq_objects,
      monthly_checks: item.monthly_checks
    }));
    const norm = units.map((item) => ({
      unit: item.unit,
      unit_type: item.unit_type,
      inspect_norm_rate: item.inspect_norm_rate,
      no_scan_checks: item.no_scan_checks
    }));
    const penalty = units.map((item) => ({
      unit: item.unit,
      unit_type: item.unit_type,
      penalty_income: item.penalty_income,
      penalty_mom: item.penalty_mom,
      penalty_yoy: item.penalty_yoy
    }));
    const rankGroups = { dept: [], town: [], soe: [] };
    units.forEach((item) => {
      const score = round1(item.inspect_norm_rate * 0.6 + item.case_pass_rate * 0.4);
      rankGroups[item.unit_type].push({
        unit: item.unit,
        score,
        inspect_norm_rate: item.inspect_norm_rate,
        case_pass_rate: item.case_pass_rate,
        over_freq_objects: item.over_freq_objects,
        no_scan_checks: item.no_scan_checks,
        highRisk: item.inspect_norm_rate < 94 || item.over_freq_objects >= 3 || item.penalty_mom > 30
      });
    });
    Object.keys(rankGroups).forEach((key) => {
      rankGroups[key].sort((a, b) => b.score - a.score);
      rankGroups[key].forEach((item, index) => { item.rank = index + 1; });
    });
    return { frequency, norm, penalty, rankGroups };
  }

  return null;
}

/* ---------------- 右下：法治效能考评晾晒 ---------------- */

function getAssessmentUnit(name) {
  const db = getDb();
  const unit = db.prepare('SELECT * FROM assessment_unit WHERE name = ?').get(name);
  if (!unit) return null;
  const quarterRanking = buildRanking(unit.unit_type, 'quarter');
  const current = quarterRanking.list.find((item) => item.name === name);
  const traces = db.prepare('SELECT * FROM trace_record WHERE unit = ? ORDER BY occurred_at DESC').all(name);
  const records = db.prepare('SELECT * FROM assessment_record WHERE unit = ? ORDER BY occurred_at DESC').all(name);
  const tasks = db.prepare('SELECT * FROM rectification_task WHERE unit = ? ORDER BY deadline').all(name);
  const groupedTraces = {};
  traces.forEach((item) => {
    if (!groupedTraces[item.category]) groupedTraces[item.category] = [];
    groupedTraces[item.category].push(item);
  });
  return {
    unit: {
      name: unit.name,
      unitType: unit.unit_type,
      typeLabel: unit.unit_type === 'dept' ? '区级部门' : unit.unit_type === 'town' ? '镇街' : '平台',
      score: current.score,
      rank: current.rank,
      total: quarterRanking.total,
      light: current.light,
      lightLabel: current.lightLabel,
      change: current.change,
      highRiskIssue: unit.high_risk_issue,
      hotspot: unit.hotspot,
      dimensions: dimensionsOf(unit, current.score)
    },
    traces,
    groupedTraces,
    records,
    tasks
  };
}

function getAssessmentPublicity() {
  const db = getDb();
  return {
    rules: db.prepare('SELECT * FROM assessment_rule ORDER BY sort_order').all(),
    records: db.prepare('SELECT * FROM assessment_record ORDER BY occurred_at DESC').all()
  };
}

function getAssessmentRisk() {
  const db = getDb();
  const all = db.prepare('SELECT * FROM risk_issue ORDER BY sort_order').all();
  return {
    issues: all.filter((item) => item.issue_type === '高频法治问题'),
    hotspots: all.filter((item) => item.issue_type === '事件高发点位'),
    briefings: db.prepare('SELECT * FROM briefing ORDER BY published_at DESC').all()
  };
}

function getAssessmentRectification() {
  const db = getDb();
  const tasks = db.prepare('SELECT * FROM rectification_task ORDER BY deadline').all();
  const byCategory = { 决策类: 0, 执法类: 0, 纠纷类: 0 };
  const done = tasks.filter((item) => item.status === '已销号').length;
  const overdue = tasks.filter((item) => item.status === '逾期').length;
  tasks.forEach((item) => { byCategory[item.category] = (byCategory[item.category] || 0) + 1; });
  return {
    tasks,
    summary: { total: tasks.length, done, overdue, byCategory }
  };
}

/* ---------------- 事件列表 ---------------- */

function listEvents(searchParams) {
  const db = getDb();
  const conditions = [];
  const params = [];
  const status = searchParams.get('status');
  const category = searchParams.get('category');
  const keyword = searchParams.get('keyword');
  const unit = searchParams.get('unit');
  if (status) { conditions.push('status = ?'); params.push(status); }
  if (category) { conditions.push('category = ?'); params.push(category); }
  if (unit) { conditions.push('unit = ?'); params.push(unit); }
  if (keyword) { conditions.push('(title LIKE ? OR event_no LIKE ? OR unit LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.prepare(`SELECT * FROM event_item ${where} ORDER BY occurred_at DESC LIMIT 100`).all(...params)
    .map((row) => ({ ...row, timeline: parseJson(row.timeline, []) }));
}

/* ---------------- 路由 ---------------- */

function handleApi(req, res, url) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { success: false, message: 'Method Not Allowed' });
    return true;
  }

  const pathname = url.pathname;

  if (pathname === '/api/health') {
    sendJson(res, 200, {
      success: true,
      data: { status: 'ok', service: '司法局法制智管综合场景驾驶舱', time: new Date().toISOString() }
    });
    return true;
  }

  if (pathname === '/api/overview') {
    sendJson(res, 200, { success: true, data: getOverview() });
    return true;
  }

  if (pathname === '/api/governance') {
    const moduleName = url.searchParams.get('module') || 'doc';
    const data = getGovernance(moduleName);
    if (!data) { sendJson(res, 404, { success: false, message: '未知模块' }); return true; }
    sendJson(res, 200, { success: true, data });
    return true;
  }

  if (pathname === '/api/dispute') {
    const section = url.searchParams.get('section') || 'civil';
    const data = getDispute(section);
    if (!data) { sendJson(res, 404, { success: false, message: '未知板块' }); return true; }
    sendJson(res, 200, { success: true, data });
    return true;
  }

  if (pathname === '/api/enforcement') {
    const section = url.searchParams.get('section') || 'personnel';
    const data = getEnforcement(section);
    if (!data) { sendJson(res, 404, { success: false, message: '未知板块' }); return true; }
    sendJson(res, 200, { success: true, data });
    return true;
  }

  if (pathname === '/api/assessment/ranking') {
    const unitType = url.searchParams.get('unitType') || 'dept';
    const period = url.searchParams.get('period') || 'quarter';
    sendJson(res, 200, { success: true, data: buildRanking(unitType, period) });
    return true;
  }

  if (pathname === '/api/assessment/unit') {
    const name = url.searchParams.get('name');
    const data = name ? getAssessmentUnit(name) : null;
    if (!data) { sendJson(res, 404, { success: false, message: '未找到单位' }); return true; }
    sendJson(res, 200, { success: true, data });
    return true;
  }

  if (pathname === '/api/assessment/units') {
    const rows = getDb().prepare('SELECT name, unit_type FROM assessment_unit ORDER BY unit_type, id').all();
    sendJson(res, 200, { success: true, data: rows });
    return true;
  }

  if (pathname === '/api/assessment/publicity') {
    sendJson(res, 200, { success: true, data: getAssessmentPublicity() });
    return true;
  }

  if (pathname === '/api/assessment/risk') {
    sendJson(res, 200, { success: true, data: getAssessmentRisk() });
    return true;
  }

  if (pathname === '/api/assessment/rectification') {
    sendJson(res, 200, { success: true, data: getAssessmentRectification() });
    return true;
  }

  if (pathname === '/api/events') {
    sendJson(res, 200, { success: true, data: listEvents(url.searchParams) });
    return true;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { success: false, message: 'API Not Found' });
    return true;
  }

  return false;
}

/* ---------------- 静态资源 ---------------- */

function serveStatic(req, res, url) {
  let relativePath;
  try {
    relativePath = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (relativePath === '/') relativePath = '/index.html';
  const filePath = path.normalize(path.join(WEB_DIR, relativePath));

  if (!filePath.startsWith(WEB_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  try {
    if (handleApi(req, res, url)) return;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }
    serveStatic(req, res, url);
  } catch (error) {
    console.error('[server] request failed:', error);
    if (!res.headersSent) {
      sendJson(res, 500, { success: false, message: 'Internal Server Error' });
    } else {
      res.end();
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`司法局法制智管综合场景驾驶舱已启动：http://${HOST}:${PORT}`);
  console.log(`API 健康检查：http://${HOST}:${PORT}/api/health`);
});
