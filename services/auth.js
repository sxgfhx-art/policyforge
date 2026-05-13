const db = require('./db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'policyforge-dev-secret-key-2026';

function register(email, password, name) {
  const list = db.users();
  if (list.find(u => u.email === email)) throw new Error('该邮箱已注册');
  const user = {
    id: db.nextId(list), email, name: name || email.split('@')[0],
    password: bcrypt.hashSync(password, 10),
    plan: 'free', scan_used: 0, scan_limit: 3, checklist_used: 0, checklist_limit: 1,
    stripe_customer_id: null, is_admin: 0, reset_token: null, reset_expires: null,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString()
  };
  list.push(user); db.saveUsers();
  return { id: user.id, email: user.email, name: user.name, plan: user.plan, scan_limit: user.scan_limit, scan_used: user.scan_used, checklist_limit: user.checklist_limit, checklist_used: user.checklist_used };
}

function login(email, password) {
  const list = db.users();
  const user = list.find(u => u.email === email);
  if (!user || !bcrypt.compareSync(password, user.password)) throw new Error('邮箱或密码错误');
  return { id: user.id, email: user.email, name: user.name, plan: user.plan, scan_used: user.scan_used, scan_limit: user.scan_limit, checklist_used: user.checklist_used, checklist_limit: user.checklist_limit };
}

function generateToken(user) {
  return jwt.sign({ id: user.id, email: user.email, plan: user.plan }, JWT_SECRET, { expiresIn: '7d' });
}

function verifyToken(token) {
  try { return jwt.verify(token, JWT_SECRET); } catch (e) { return null; }
}

function getUser(id) {
  const list = db.users();
  const u = list.find(u => u.id === id);
  if (!u) return null;
  const { password, reset_token, reset_expires, ...safe } = u;
  return safe;
}

function _findUser(id) {
  const list = db.users();
  const idx = list.findIndex(u => u.id === id);
  return { list, idx, user: idx >= 0 ? list[idx] : null };
}

function consumeScanQuota(userId) {
  const { list, idx, user } = _findUser(userId);
  if (!user) throw new Error('用户不存在');
  if (user.plan === 'agency') return true;
  if (user.scan_used >= user.scan_limit) throw new Error('扫描次数已用完');
  list[idx].scan_used++; db.saveUsers();
  return true;
}

function consumeChecklistQuota(userId) {
  const { list, idx, user } = _findUser(userId);
  if (!user) throw new Error('用户不存在');
  if (user.plan === 'agency') return true;
  if (user.checklist_used >= user.checklist_limit) throw new Error('清单生成次数已用完');
  list[idx].checklist_used++; db.saveUsers();
  return true;
}

function updatePlan(userId, plan) {
  const limits = { free: { scan_limit: 3, checklist_limit: 1 }, pro: { scan_limit: 999999, checklist_limit: 999999 }, agency: { scan_limit: 999999, checklist_limit: 999999 } };
  const { list, idx, user } = _findUser(userId);
  if (!user) throw new Error('用户不存在');
  const lim = limits[plan] || limits.free;
  list[idx].plan = plan;
  list[idx].scan_limit = lim.scan_limit;
  list[idx].checklist_limit = lim.checklist_limit;
  list[idx].updated_at = new Date().toISOString();
  db.saveUsers();
}

function saveScanHistory(userId, listing, country, result) {
  const list = db.scans();
  list.push({ id: db.nextId(list), user_id: userId, listing: listing ? listing.substring(0, 500) : '', country, risk_score: (result && result.risk_score) || 0, risk_level: (result && result.overall_risk) || 'unknown', result: JSON.stringify(result), created_at: new Date().toISOString() });
  db.saveScans();
}

function getScanHistory(userId, limit) {
  limit = limit || 20;
  return db.scans().filter(s => s.user_id === userId).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, limit);
}

function getScanHistoryDetail(id, userId) {
  return db.scans().find(s => s.id === id && s.user_id === userId);
}

function createResetToken(email) {
  const { list, idx } = _findUser(list.findIndex ? null : null);
  const ul = db.users();
  const u = ul.find(u => u.email === email);
  if (!u) return null;
  const token = crypto.randomBytes(32).toString('hex');
  u.reset_token = token;
  u.reset_expires = new Date(Date.now() + 3600000).toISOString();
  db.saveUsers();
  return token;
}

function resetPassword(token, newPassword) {
  const ul = db.users();
  const u = ul.find(u => u.reset_token === token && u.reset_expires && new Date(u.reset_expires) > new Date());
  if (!u) throw new Error('链接已过期或无效');
  u.password = bcrypt.hashSync(newPassword, 10);
  u.reset_token = null;
  u.reset_expires = null;
  db.saveUsers();
  return true;
}

function adminGetUsers() {
  return db.users().map(({ password, reset_token, reset_expires, ...rest }) => rest);
}

function adminGetStats() {
  const ul = db.users();
  const sl = db.scans();
  return {
    totalUsers: ul.length,
    totalScans: sl.length,
    proUsers: ul.filter(u => u.plan === 'pro').length,
    agencyUsers: ul.filter(u => u.plan === 'agency').length,
    todayUsers: ul.filter(u => u.created_at && u.created_at.substring(0, 10) === new Date().toISOString().substring(0, 10)).length
  };
}

function adminSetPlan(userId, plan) { updatePlan(userId, plan); return true; }

function adminResetQuota(userId) {
  const { list, idx } = _findUser(userId);
  if (idx < 0) return false;
  list[idx].scan_used = 0; list[idx].checklist_used = 0; db.saveUsers();
  return true;
}

function requireAdmin(req, res, next) {
  const u = db.users().find(u => u.id === req.user.id);
  if (!u || !u.is_admin) return res.status(403).json({ error: '需要管理员权限' });
  next();
}

module.exports = {
  register, login, generateToken, verifyToken, getUser,
  consumeScanQuota, consumeChecklistQuota, updatePlan,
  saveScanHistory, getScanHistory, getScanHistoryDetail,
  createResetToken, resetPassword,
  adminGetUsers, adminGetStats, adminSetPlan, adminResetQuota, requireAdmin
};
