require('dotenv').config({ override: true });
const express = require('express');
const path = require('path');
const apiRoutes = require('./routes/api');
const authRoutes = require('./routes/auth');
const paymentRoutes = require('./routes/payment');
const shopifyRoutes = require('./routes/shopify');

const app = express();
const PORT = process.env.PORT || 3000;

// Health check for monitoring
app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// Stripe webhook: 需要 raw body（在 json 解析前）
app.post('/api/payment/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const payment = require('./services/payment');
    const sig = req.headers['stripe-signature'];
    const result = await payment.handleWebhook(req.body, sig);
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 首页 = Landing Page
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'landing.html')));

// 中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// API 路由
app.use('/api', apiRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/shopify', shopifyRoutes);

// 启动服务器
app.listen(PORT, () => {
  console.log(`┌───────────────────────────────────┐`);
  console.log(`│                                   │`);
  console.log(`│   PolicyForge 合规助手 v1.0       │`);
  console.log(`│                                   │`);
  console.log(`│   🌐 http://localhost:${PORT}    │`);
  console.log(`│                                   │`);
  console.log(`│   📋 API:                         │`);
  console.log(`│   GET  /api/countries              │`);
  console.log(`│   GET  /api/categories             │`);
  console.log(`│   POST /api/scan                   │`);
  console.log(`│   POST /api/checklist              │`);
  console.log(`│                                   │`);
  console.log(`└───────────────────────────────────┘`);
});
