const express = require('express');
const router = express.Router();
const shopify = require('../services/shopify');
const compliance = require('../services/compliance');

// 存储 OAuth nonce（简化版，生产环境应用 session）
const nonceStore = new Map();

/**
 * Shopify OAuth 安装入口
 * GET /shopify/auth?shop=xxx.myshopify.com
 */
router.get('/auth', (req, res) => {
  const { shop } = req.query;
  if (!shop) {
    return res.status(400).send('Missing shop parameter');
  }

  // 检查 shop 域名格式
  if (!shop.match(/^[a-zA-Z0-9][a-zA-Z0-9\-]*\.myshopify\.com$/)) {
    return res.status(400).send('Invalid shop domain');
  }

  const { url, nonce } = shopify.buildAuthUrl(shop);
  nonceStore.set(shop, nonce);

  res.redirect(url);
});

/**
 * OAuth 回调
 * GET /shopify/auth/callback?code=xxx&shop=xxx&hmac=xxx&state=xxx
 */
router.get('/auth/callback', async (req, res) => {
  try {
    const { shop, code, hmac, state } = req.query;

    // 验证 HMAC
    if (!shopify.verifyHmac(req.query)) {
      return res.status(400).send('HMAC verification failed');
    }

    // 非生产环境跳过 nonce 验证
    if (process.env.NODE_ENV === 'production' && nonceStore.get(shop) !== state) {
      return res.status(400).send('Invalid state');
    }

    // 交换 access token
    const accessToken = await shopify.exchangeToken(shop, code);
    shopify.saveShopToken(shop, accessToken, req.query.scope || '');

    nonceStore.delete(shop);

    // 重定向到嵌入式应用页面
    const appUrl = `https://${shop}/admin/apps/${shopify.SHOPIFY_API_KEY}`;
    res.redirect(appUrl);
  } catch (error) {
    console.error('OAuth callback error:', error.message);
    res.status(500).send('Installation failed: ' + error.message);
  }
});

/**
 * 获取已安装 shop 的产品列表
 * GET /shopify/api/products?shop=xxx.myshopify.com&limit=10
 */
router.get('/api/products', async (req, res) => {
  try {
    const { shop, limit } = req.query;
    if (!shop) return res.status(400).json({ error: 'Missing shop parameter' });

    const products = await shopify.getProducts(shop, parseInt(limit) || 10);
    const formatted = products.map(p => ({
      id: p.id,
      title: p.title,
      description: p.body_html ? p.body_html.replace(/<[^>]*>/g, '').trim() : '',
      vendor: p.vendor,
      product_type: p.product_type,
      handle: p.handle
    }));

    res.json({ products: formatted });
  } catch (error) {
    console.error('Get products error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

/**
 * 扫描单个产品
 * POST /shopify/api/scan
 */
router.post('/api/scan', async (req, res) => {
  try {
    const { shop, productId, country } = req.body;
    if (!shop || !productId || !country) {
      return res.status(400).json({ error: 'Missing parameters' });
    }

    const product = await shopify.getProduct(shop, productId);
    const listing = [product.title, product.body_html ? product.body_html.replace(/<[^>]*>/g, '').trim() : '']
      .filter(Boolean).join('. ');

    const report = await compliance.scanListing(listing, country);
    const quickWords = compliance.quickRiskWordCheck(listing);

    res.json({
      product: { id: product.id, title: product.title, vendor: product.vendor },
      quick_risk_words: quickWords,
      report
    });
  } catch (error) {
    console.error('Shopify scan error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Webhook - 应用卸载
 * POST /shopify/webhook/uninstall
 */
router.post('/webhook/uninstall', async (req, res) => {
  try {
    const shop = req.headers['x-shopify-shop-domain'];
    if (shop) {
      shopify.markUninstalled(shop);
      console.log(`Shop ${shop} uninstalled`);
    }
    res.sendStatus(200);
  } catch (error) {
    console.error('Uninstall webhook error:', error.message);
    res.sendStatus(200); // 始终返回 200
  }
});

module.exports = router;
