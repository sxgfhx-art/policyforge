const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const db = new Database(path.join(DB_DIR, 'policyforge.db'));

// 启用 WAL 模式提高并发性能
db.pragma('journal_mode = WAL');

// 兼容旧数据库：添加 stripe_customer_id 列
try { db.exec('ALTER TABLE users ADD COLUMN stripe_customer_id TEXT'); } catch (e) { /* already exists */ }

// 初始化表结构
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT,
    plan TEXT DEFAULT 'free',
    scan_used INTEGER DEFAULT 0,
    scan_limit INTEGER DEFAULT 3,
    checklist_used INTEGER DEFAULT 0,
    checklist_limit INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT (datetime('now')),
    updated_at DATETIME DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS scan_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    listing TEXT,
    country TEXT,
    result TEXT,
    risk_score INTEGER,
    risk_level TEXT,
    created_at DATETIME DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

module.exports = db;
