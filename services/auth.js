const db = require('./db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'policyforge-dev-secret-key-2026';
const SALT_ROUNDS = 10;

/**
 * 注册新用户
 */
function register(email, password, name) {
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    throw new Error('该邮箱已注册');
  }

  const hashed = bcrypt.hashSync(password, SALT_ROUNDS);
  const result = db.prepare(
    'INSERT INTO users (email, password, name) VALUES (?, ?, ?)'
  ).run(email, hashed, name || email.split('@')[0]);

  return { id: result.lastInsertRowid, email, name: name || email.split('@')[0], plan: 'free', scan_limit: 3, scan_used: 0, checklist_limit: 1, checklist_used: 0 };
}

/**
 * 登录验证
 */
function login(email, password) {
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) {
    throw new Error('邮箱或密码错误');
  }

  if (!bcrypt.compareSync(password, user.password)) {
    throw new Error('邮箱或密码错误');
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    plan: user.plan,
    scan_used: user.scan_used,
    scan_limit: user.scan_limit,
    checklist_used: user.checklist_used,
    checklist_limit: user.checklist_limit
  };
}

/**
 * 生成 JWT Token
 */
function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, plan: user.plan },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * 验证 JWT Token
 */
function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (e) {
    return null;
  }
}

/**
 * 获取用户信息
 */
function getUser(id) {
  return db.prepare('SELECT id, email, name, plan, scan_used, scan_limit, checklist_used, checklist_limit, stripe_customer_id, created_at FROM users WHERE id = ?').get(id);
}

/**
 * 消费一次扫描额度
 */
function consumeScanQuota(userId) {
  const user = db.prepare('SELECT scan_used, scan_limit, plan FROM users WHERE id = ?').get(userId);
  if (!user) throw new Error('用户不存在');
  if (user.plan === 'agency') return true; // Agency 不限
  if (user.scan_used >= user.scan_limit) throw new Error('扫描次数已用完');
  db.prepare('UPDATE users SET scan_used = scan_used + 1 WHERE id = ?').run(userId);
  return true;
}

/**
 * 消费一次清单额度
 */
function consumeChecklistQuota(userId) {
  const user = db.prepare('SELECT checklist_used, checklist_limit, plan FROM users WHERE id = ?').get(userId);
  if (!user) throw new Error('用户不存在');
  if (user.plan === 'agency') return true;
  if (user.checklist_used >= user.checklist_limit) throw new Error('清单生成次数已用完');
  db.prepare('UPDATE users SET checklist_used = checklist_used + 1 WHERE id = ?').run(userId);
  return true;
}

/**
 * 更新用户套餐
 */
function updatePlan(userId, plan) {
  const limits = {
    free: { scan_limit: 3, checklist_limit: 1 },
    pro: { scan_limit: 999999, checklist_limit: 999999 },
    agency: { scan_limit: 999999, checklist_limit: 999999 }
  };
  const lim = limits[plan] || limits.free;
  db.prepare(
    'UPDATE users SET plan = ?, scan_limit = ?, checklist_limit = ?, updated_at = datetime("now") WHERE id = ?'
  ).run(plan, lim.scan_limit, lim.checklist_limit, userId);
}

/**
 * 保存扫描历史
 */
function saveScanHistory(userId, listing, country, result) {
  const riskScore = (result && result.risk_score) || 0;
  const riskLevel = (result && result.overall_risk) || 'unknown';
  db.prepare(
    'INSERT INTO scan_history (user_id, listing, country, result, risk_score, risk_level) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(userId, listing, country, JSON.stringify(result), riskScore, riskLevel);
}

/**
 * 获取扫描历史列表
 */
function getScanHistory(userId, limit = 20) {
  return db.prepare(
    'SELECT id, listing, country, risk_score, risk_level, created_at FROM scan_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ?'
  ).all(userId, limit);
}

/**
 * 获取单条扫描历史详情
 */
function getScanHistoryDetail(id, userId) {
  return db.prepare(
    'SELECT * FROM scan_history WHERE id = ? AND user_id = ?'
  ).get(id, userId);
}

/**
 * 创建密码重置 token
 */
function createResetToken(email) {
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (!user) return null; // 不暴露用户是否存在

  const crypto = require('crypto');
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 3600000).toISOString(); // 1小时

  db.prepare('INSERT INTO password_resets (email, token, expires) VALUES (?, ?, ?)').run(email, token, expires);
  return token;
}

/**
 * 验证并重置密码
 */
function resetPassword(token, newPassword) {
  const record = db.prepare('SELECT * FROM password_resets WHERE token = ? AND used = 0 AND expires > datetime("now")').get(token);
  if (!record) throw new Error('链接已过期或无效');

  const bcrypt = require('bcryptjs');
  const hashed = bcrypt.hashSync(newPassword, 10);

  db.prepare('UPDATE users SET password = ? WHERE email = ?').run(hashed, record.email);
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(record.id);
  return true;
}

/**
 * Admin: 获取所有用户
 */
function adminGetUsers() {
  return db.prepare('SELECT id, email, name, plan, scan_used, scan_limit, checklist_used, checklist_limit, is_admin, created_at FROM users ORDER BY created_at DESC').all();
}

/**
 * Admin: 获取统计数据
 */
function adminGetStats() {
  const totalUsers = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  const totalScans = db.prepare('SELECT COUNT(*) as c FROM scan_history').get().c;
  const proUsers = db.prepare("SELECT COUNT(*) as c FROM users WHERE plan = 'pro'").get().c;
  const agencyUsers = db.prepare("SELECT COUNT(*) as c FROM users WHERE plan = 'agency'").get().c;
  const todayUsers = db.prepare("SELECT COUNT(*) as c FROM users WHERE date(created_at) = date('now')").get().c;
  return { totalUsers, totalScans, proUsers, agencyUsers, todayUsers };
}

/**
 * Admin: 手动设置用户套餐
 */
function adminSetPlan(userId, plan) {
  updatePlan(userId, plan);
  return true;
}

/**
 * Admin: 重置用户扫描额度
 */
function adminResetQuota(userId) {
  db.prepare('UPDATE users SET scan_used = 0, checklist_used = 0 WHERE id = ?').run(userId);
  return true;
}

/**
 * Admin 中间件
 */
function requireAdmin(req, res, next) {
  const user = db.prepare('SELECT is_admin FROM users WHERE id = ?').get(req.user.id);
  if (!user || !user.is_admin) {
    return res.status(403).json({ error: '需要管理员权限' });
  }
  next();
}

module.exports = {
  register, login, generateToken, verifyToken, getUser,
  consumeScanQuota, consumeChecklistQuota, updatePlan,
  saveScanHistory, getScanHistory, getScanHistoryDetail,
  createResetToken, resetPassword,
  adminGetUsers, adminGetStats, adminSetPlan, adminResetQuota, requireAdmin
};
