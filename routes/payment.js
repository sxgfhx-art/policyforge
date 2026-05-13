const express = require('express');
const router = express.Router();
const payment = require('../services/payment');
const { requireAuth } = require('../services/middleware');

// 获取套餐列表
router.get('/plans', (req, res) => {
  res.json({ plans: payment.getPlans() });
});

// 创建支付会话
router.post('/checkout', requireAuth, async (req, res) => {
  try {
    const { plan } = req.body;
    if (!plan || !['pro', 'agency'].includes(plan)) {
      return res.status(400).json({ error: '无效的套餐' });
    }

    const session = await payment.createCheckoutSession(req.user.id, plan);
    res.json({ url: session.url });
  } catch (error) {
    console.error('创建支付会话失败:', error.message);
    res.status(500).json({ error: '创建支付失败' });
  }
});

// 获取当前用户订阅信息
router.get('/subscription', requireAuth, (req, res) => {
  const auth = require('../services/auth');
  const user = auth.getUser(req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });

  res.json({
    plan: user.plan,
    scan_limit: user.scan_limit,
    scan_used: user.scan_used,
    checklist_limit: user.checklist_limit,
    checklist_used: user.checklist_used
  });
});

module.exports = router;
