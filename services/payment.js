const Stripe = require('stripe');
const auth = require('./auth');

const STRIPE_KEY = process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder';
const stripe = new Stripe(STRIPE_KEY);

// 定价配置
const PLANS = {
  free: { name: 'Free', nameEn: 'Free', price: 0, priceId: null, scans: 3, checklists: 1 },
  pro: { name: 'Pro', nameEn: 'Pro', price: 99, priceId: process.env.STRIPE_PRICE_PRO || 'price_pro_placeholder', scans: 999999, checklists: 999999 },
  agency: { name: 'Agency', nameEn: 'Agency', price: 299, priceId: process.env.STRIPE_PRICE_AGENCY || 'price_agency_placeholder', scans: 999999, checklists: 999999 }
};

/**
 * 创建 Stripe Checkout Session
 */
async function createCheckoutSession(userId, planKey) {
  const plan = PLANS[planKey];
  if (!plan || !plan.priceId) throw new Error('Invalid plan');

  const user = auth.getUser(userId);
  if (!user) throw new Error('User not found');

  // 检查是否已有 Stripe customer ID
  let customerId = user.stripe_customer_id;

  const sessionConfig = {
    mode: 'subscription',
    line_items: [{ price: plan.priceId, quantity: 1 }],
    success_url: `${process.env.BASE_URL || 'http://localhost:3000'}/pricing.html?session_id={CHECKOUT_SESSION_ID}&status=success`,
    cancel_url: `${process.env.BASE_URL || 'http://localhost:3000'}/pricing.html?status=canceled`,
    metadata: { userId: String(userId), plan: planKey },
    allow_promotion_codes: true,
    billing_address_collection: 'auto',
  };

  if (customerId) {
    sessionConfig.customer = customerId;
  } else {
    sessionConfig.customer_email = user.email;
  }

  const session = await stripe.checkout.sessions.create(sessionConfig);
  return { url: session.url, sessionId: session.id };
}

/**
 * 处理 Webhook 事件
 */
async function handleWebhook(payload, signature) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || 'whsec_placeholder';
  let event;

  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch (err) {
    throw new Error('Webhook signature verification failed');
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const userId = parseInt(session.metadata.userId);
      const plan = session.metadata.plan;

      if (userId && plan && PLANS[plan]) {
        const db = require('./db');
        // 保存 stripe customer ID
        if (session.customer) {
          db.prepare('UPDATE users SET stripe_customer_id = ? WHERE id = ?').run(String(session.customer), userId);
        }
        auth.updatePlan(userId, plan);
        console.log(`User ${userId} upgraded to ${plan}`);
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object;
      // 降级为 free
      const customerId = subscription.customer;
      const db = require('./db');
      const user = db.prepare('SELECT id FROM users WHERE stripe_customer_id = ?').get(customerId);
      if (user) {
        auth.updatePlan(user.id, 'free');
        console.log(`User ${user.id} subscription canceled, downgraded to free`);
      }
      break;
    }
  }

  return { received: true };
}

/**
 * 获取套餐信息
 */
function getPlans() {
  return {
    free: { ...PLANS.free },
    pro: { ...PLANS.pro, priceId: undefined }, // 隐藏 priceId
    agency: { ...PLANS.agency, priceId: undefined }
  };
}

module.exports = { createCheckoutSession, handleWebhook, getPlans, PLANS };
