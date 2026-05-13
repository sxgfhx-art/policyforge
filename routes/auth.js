const express = require('express');
const router = express.Router();
const auth = require('../services/auth');
const { requireAuth } = require('../services/middleware');

// 注册
router.post('/register', (req, res) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password) return res.status(400).json({ error: '邮箱和密码不能为空' });
    if (password.length < 6) return res.status(400).json({ error: '密码至少 6 位' });

    const user = auth.register(email, password, name);
    const token = auth.generateToken(user);
    res.json({ user, token, message: '注册成功' });
  } catch (error) {
    if (error.message === '该邮箱已注册') {
      res.status(409).json({ error: error.message });
    } else {
      res.status(500).json({ error: '注册失败' });
    }
  }
});

// 登录
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: '邮箱和密码不能为空' });

    const user = auth.login(email, password);
    const token = auth.generateToken(user);
    res.json({ user, token });
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
});

// 获取当前用户信息
router.get('/me', requireAuth, (req, res) => {
  const user = auth.getUser(req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  res.json({ user });
});

// 获取扫描历史
router.get('/history', requireAuth, (req, res) => {
  const list = auth.getScanHistory(req.user.id, parseInt(req.query.limit) || 20);
  const detail = list.map(h => ({
    ...h,
    // 截取 listing 前缀展示
    listing_preview: h.listing ? h.listing.substring(0, 80) : ''
  }));
  res.json({ list: detail });
});

// 获取单条历史详情
router.get('/history/:id', requireAuth, (req, res) => {
  const detail = auth.getScanHistoryDetail(parseInt(req.params.id), req.user.id);
  if (!detail) return res.status(404).json({ error: '记录不存在' });
  detail.result = typeof detail.result === 'string' ? JSON.parse(detail.result) : detail.result;
  res.json(detail);
});

// 忘记密码 - 发送重置链接
router.post('/forgot-password', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: '请输入邮箱' });

  const token = auth.createResetToken(email);
  // 始终返回成功（防止邮箱枚举攻击）
  const resetUrl = `${process.env.BASE_URL || 'http://localhost:3000'}/reset-password.html?token=${token || 'demo'}`;
  res.json({ message: '如果该邮箱已注册，重置链接将发送到您的邮箱', resetUrl });
});

// 重置密码
router.post('/reset-password', (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) return res.status(400).json({ error: '参数不完整' });
    if (password.length < 6) return res.status(400).json({ error: '密码至少6位' });

    auth.resetPassword(token, password);
    res.json({ message: '密码重置成功，请登录' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Admin: 统计
router.get('/admin/stats', requireAuth, auth.requireAdmin, (req, res) => {
  res.json(auth.adminGetStats());
});

// Admin: 用户列表
router.get('/admin/users', requireAuth, auth.requireAdmin, (req, res) => {
  res.json({ users: auth.adminGetUsers() });
});

// Admin: 设置套餐
router.post('/admin/set-plan', requireAuth, auth.requireAdmin, (req, res) => {
  const { userId, plan } = req.body;
  auth.adminSetPlan(parseInt(userId), plan);
  res.json({ ok: true });
});

// Admin: 重置额度
router.post('/admin/reset-quota', requireAuth, auth.requireAdmin, (req, res) => {
  const { userId } = req.body;
  auth.adminResetQuota(parseInt(userId));
  res.json({ ok: true });
});

module.exports = router;
