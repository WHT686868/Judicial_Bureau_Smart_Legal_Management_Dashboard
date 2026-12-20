const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'dashboard.db');

let dbInstance = null;

function ensureDataDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function removeDbFiles() {
  [DB_PATH, `${DB_PATH}-wal`, `${DB_PATH}-shm`].forEach((file) => {
    if (fs.existsSync(file)) fs.rmSync(file);
  });
}

function initDb(options = {}) {
  const { reset = false } = options;
  ensureDataDir();

  if (reset) {
    if (dbInstance) {
      dbInstance.close();
      dbInstance = null;
    }
    removeDbFiles();
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);

  const row = db.prepare('SELECT COUNT(*) AS count FROM kpi_metric').get();
  if (row.count === 0) {
    const seed = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
    db.exec(seed);
  }

  return db;
}

function getDb() {
  if (!dbInstance) {
    dbInstance = initDb();
  }
  return dbInstance;
}

module.exports = { getDb, initDb, DB_PATH, ROOT };
