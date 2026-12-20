const { initDb, DB_PATH } = require('../server/db');

const reset = process.argv.includes('--reset');
const db = initDb({ reset });

const counts = {
  'KPI 指标': 'kpi_metric',
  '规范性文件': 'policy_doc',
  '重大行政决策': 'decision_item',
  '政府合同': 'contract_record',
  '考评单位': 'assessment_unit',
  '事件': 'event_item'
};

const summary = Object.entries(counts)
  .map(([label, table]) => `${label} ${db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count} 条`)
  .join(' / ');

db.close();

console.log(`数据库初始化完成：${DB_PATH}`);
console.log(summary);
