-- 司法局法制智管综合场景驾驶舱 · 数据表结构
-- 说明：所有业务数据均为演示数据，不包含真实个人信息。

-- 核心 KPI（基础质效指标 / 业务总量指标）
CREATE TABLE IF NOT EXISTS kpi_metric (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  scope TEXT NOT NULL,              -- basic 基础质效 / total 业务总量
  group_name TEXT NOT NULL,         -- 制度管理 / 行政执法 / 纠纷化解 / 综合评价
  label TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT DEFAULT '',
  target REAL,
  delta REAL,
  sort_order INTEGER DEFAULT 0
);

-- 左上：依法行政决策制度管理 各板块统计
CREATE TABLE IF NOT EXISTS gov_module_stat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  module TEXT NOT NULL,             -- doc / decision / contract / affair
  item_key TEXT NOT NULL,
  item_name TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT DEFAULT '',
  hint TEXT DEFAULT '',
  sub_values TEXT,                  -- JSON，例如专项代理各子项
  sort_order INTEGER DEFAULT 0,
  UNIQUE (module, item_key)
);

-- 规范性文件
CREATE TABLE IF NOT EXISTS policy_doc (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  year INTEGER NOT NULL,
  status TEXT NOT NULL,             -- 现行有效 / 已废止 / 已失效
  issued_at TEXT,
  effective_at TEXT,
  summary TEXT,
  procedures TEXT                   -- JSON: [{name, done, date, material, note}]
);

CREATE TABLE IF NOT EXISTS cleanup_report (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year INTEGER NOT NULL,
  title TEXT NOT NULL,
  abolished INTEGER DEFAULT 0,
  invalidated INTEGER DEFAULT 0,
  published_at TEXT,
  summary TEXT,
  content TEXT
);

-- 重大行政决策
CREATE TABLE IF NOT EXISTS decision_item (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  year INTEGER NOT NULL,
  category TEXT,
  stage TEXT,                       -- 目录公开 / 程序履行 / 后评估
  procedures TEXT,                  -- JSON: [{name, done, date, material, note}]
  eval_due_date TEXT,
  eval_status TEXT,                 -- 已完成 / 待评估 / 已提醒
  eval_report TEXT,
  official_url TEXT,
  published_at TEXT
);

-- 政府合同
CREATE TABLE IF NOT EXISTS contract_record (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contract_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  amount REAL,
  sign_date TEXT,
  review_status TEXT,               -- 已审查 / 待审查
  review_date TEXT,
  filing_status TEXT,               -- 已备案 / 未备案 / 逾期备案
  filing_date TEXT,
  risk_level TEXT,                  -- 高 / 中 / 低 / —
  risk_status TEXT,                 -- 待处置 / 处置中 / 已处置 / —
  risk_deadline TEXT,
  risk_note TEXT
);

-- 其他涉法事务
CREATE TABLE IF NOT EXISTS legal_affair_stat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL UNIQUE,
  value INTEGER NOT NULL,
  unit TEXT DEFAULT '件',
  sub_values TEXT,
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS legal_affair_item (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  item_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  department TEXT,
  handler TEXT,
  status TEXT,
  occurred_at TEXT,
  detail TEXT
);

-- 右上：矛盾纠纷多元化解
CREATE TABLE IF NOT EXISTS dispute_stat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  section TEXT NOT NULL,            -- civil 民事纠纷调处 / admin 行政争议化解
  item_key TEXT NOT NULL,
  label TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT DEFAULT '',
  sort_order INTEGER DEFAULT 0,
  UNIQUE (section, item_key)
);

CREATE TABLE IF NOT EXISTS dispute_extra (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_key TEXT NOT NULL,          -- source / platform / org_type / mediation_town / mediation_org / mediation_person / admin_month / civil_case
  name TEXT NOT NULL,
  value REAL NOT NULL,
  extra TEXT,
  sort_order INTEGER DEFAULT 0
);

-- 左下：行政执法办案监督
CREATE TABLE IF NOT EXISTS enforcement_trend (
  month TEXT PRIMARY KEY,
  inspection_total INTEGER NOT NULL,
  inspection_norm_rate REAL NOT NULL,
  punishment_cases INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS enforcement_unit_stat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unit TEXT NOT NULL UNIQUE,
  unit_type TEXT NOT NULL,          -- dept 区级部门 / town 镇街 / soe 国企
  officers INTEGER DEFAULT 0,
  valid_certs INTEGER DEFAULT 0,
  expiring_certs INTEGER DEFAULT 0,
  inspections INTEGER DEFAULT 0,
  inspect_norm_rate REAL DEFAULT 0,
  over_freq_objects INTEGER DEFAULT 0,
  no_scan_checks INTEGER DEFAULT 0,
  filed INTEGER DEFAULT 0,
  processing INTEGER DEFAULT 0,
  closed INTEGER DEFAULT 0,
  case_error_rate REAL DEFAULT 0,
  case_pass_rate REAL DEFAULT 0,
  penalty_income REAL DEFAULT 0,
  penalty_mom REAL DEFAULT 0,
  penalty_yoy REAL DEFAULT 0,
  merged_count INTEGER DEFAULT 0,
  unmerged_checks INTEGER DEFAULT 0,
  plan_total INTEGER DEFAULT 0,
  plan_done INTEGER DEFAULT 0,
  monthly_checks TEXT               -- JSON: [{month, total, over_freq}]
);

CREATE TABLE IF NOT EXISTS inspection_rank (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month TEXT NOT NULL,
  unit TEXT NOT NULL,
  unit_type TEXT NOT NULL,
  norm_rate REAL NOT NULL,
  rank INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS enforcement_warning (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  warning_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  unit TEXT NOT NULL,
  type TEXT NOT NULL,               -- 检查规范 / 案卷质量 / 罚没异常 / 检查频次 / 检查计划
  level TEXT NOT NULL,              -- 红色 / 橙色 / 黄色 / 蓝色
  status TEXT NOT NULL,             -- 待处置 / 处置中 / 已办结
  occurred_at TEXT NOT NULL,
  detail TEXT
);

CREATE TABLE IF NOT EXISTS enforcer_cert (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cert_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  dept TEXT NOT NULL,
  cert_type TEXT,
  valid_until TEXT,
  status TEXT                       -- 有效 / 临期 / 过期
);

CREATE TABLE IF NOT EXISTS training_session (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_date TEXT,
  topic TEXT,
  times INTEGER,
  attendees INTEGER,
  depts TEXT,
  detail TEXT
);

CREATE TABLE IF NOT EXISTS inspection_plan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unit TEXT NOT NULL,
  unit_type TEXT NOT NULL,          -- town 镇街年度计划 / dept 部门月度计划
  year INTEGER,
  month INTEGER,
  title TEXT,
  plan_count INTEGER,
  done_count INTEGER,
  status TEXT
);

CREATE TABLE IF NOT EXISTS credit_missing_task (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_no TEXT NOT NULL UNIQUE,
  credit_code TEXT,
  target_name TEXT,
  dept TEXT,
  task_date TEXT,
  status TEXT
);

-- 右下：法治效能考评晾晒
CREATE TABLE IF NOT EXISTS assessment_unit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  unit_type TEXT NOT NULL,          -- dept / town / platform
  base_score REAL NOT NULL,
  change_base REAL DEFAULT 0,
  high_risk_issue TEXT,
  hotspot TEXT,
  lon REAL,
  lat REAL,
  label_show INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS assessment_rule (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unit_type TEXT NOT NULL,          -- 通用 / 部门 / 镇街 / 平台
  category TEXT NOT NULL,
  item TEXT NOT NULL,
  standard TEXT,
  deduct_standard TEXT,
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS assessment_record (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unit TEXT NOT NULL,
  period TEXT NOT NULL,
  reason TEXT NOT NULL,
  points REAL NOT NULL,             -- 负数为扣分，正数为加分
  record_type TEXT NOT NULL,        -- 扣分 / 加分
  basis TEXT,
  related_type TEXT,                -- 合同 / 执法案卷 / 决策文件 / 纠纷工单 / 制度文件
  related_no TEXT,
  related_title TEXT,
  occurred_at TEXT
);

CREATE TABLE IF NOT EXISTS rectification_task (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unit TEXT NOT NULL,
  category TEXT NOT NULL,           -- 决策类 / 执法类 / 纠纷类
  issue TEXT NOT NULL,
  deadline TEXT,
  status TEXT NOT NULL,             -- 逾期 / 整改中 / 已销号
  progress INTEGER DEFAULT 0,
  guide TEXT
);

CREATE TABLE IF NOT EXISTS trace_record (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unit TEXT NOT NULL,
  category TEXT NOT NULL,           -- 合同 / 执法案卷 / 决策文件 / 纠纷工单
  record_no TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT,
  issue TEXT,
  occurred_at TEXT
);

CREATE TABLE IF NOT EXISTS risk_issue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_type TEXT NOT NULL,         -- 高频法治问题 / 事件高发点位
  name TEXT NOT NULL,
  count INTEGER NOT NULL,
  trend TEXT,
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS briefing (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  content TEXT,
  published_at TEXT
);

-- 事件列表 / 行政决策事件预警
CREATE TABLE IF NOT EXISTS event_item (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,           -- 行政决策 / 行政执法 / 矛盾纠纷 / 政府合同 / 规范性文件
  source TEXT,
  unit TEXT,
  level TEXT,                       -- 红色 / 橙色 / 黄色 / 蓝色
  status TEXT,                      -- 待处置 / 处置中 / 已办结
  occurred_at TEXT,
  content TEXT,
  timeline TEXT                     -- JSON: [{time, node, status, note}]
);
