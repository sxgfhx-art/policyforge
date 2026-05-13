/**
 * Shopify 服务 - OAuth、产品获取、认证
 */
const crypto = require('crypto');
const db = require('./db');

// 初始化 Shopify shops 表
db.exec(`
  CREATE TABLE IF NOT EXISTS shopify_shops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop TEXT UNIQUE NOT NULL,
    access_token TEXT NOT NULL,
    scope TEXT,
    installed_at DATETIME DEFAULT (datetime('now')),
    uninstalled_at DATETIME
  );
`);

const SHOPIFY_API_KEY = process.env.SHOPIFY_API_KEY || '';
const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET || '';
const SHOPIFY_SCOPES = process.env.SHOPIFY_SCOPES || 'read_products,read_themes';
const HOST = process.env.BASE_URL || 'http://localhost:3000';

/**
 * Shopify OAuth 验证 HMAC
 */
function verifyHmac(query) {
  const hmac = query.hmac;
  const params = { ...query };
  delete params.hmac;
  const message = Object.keys(params)
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join('&');
  const generated = crypto.createHmac('sha256', SHOPIFY_API_SECRET).update(message).digest('hex');
  return generated === hmac;
}

/**
 * 构建 Shopify OAuth 重定向 URL
 */
function buildAuthUrl(shop) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const redirectUri = `${HOST}/shopify/auth/callback`;
  const params = new URLSearchParams({
    client_id: SHOPIFY_API_KEY,
    scope: SHOPIFY_SCOPES,
    redirect_uri: redirectUri,
    state: nonce,
  });
  return { url: `https://${shop}/admin/oauth/authorize?${params.toString()}`, nonce };
}

/**
 * 交换 code 获取 access token
 */
async function exchangeToken(shop, code) {
  const resp = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: SHOPIFY_API_KEY,
      client_secret: SHOPIFY_API_SECRET,
      code
    })
  });
  const data = await resp.json();
  if (data.errors || !data.access_token) {
    throw new Error(data.errors || 'Token exchange failed');
  }
  return data.access_token;
}

/**
 * 保存或更新 shop 的 access token
 */
function saveShopToken(shop, accessToken, scope) {
  const existing = db.prepare('SELECT id FROM shopify_shops WHERE shop = ?').get(shop);
  if (existing) {
    db.prepare('UPDATE shopify_shops SET access_token = ?, scope = ?, installed_at = datetime("now") WHERE shop = ?')
      .run(accessToken, scope, shop);
  } else {
    db.prepare('INSERT INTO shopify_shops (shop, access_token, scope) VALUES (?, ?, ?)')
      .run(shop, accessToken, scope);
  }
}

/**
 * 获取 shop 的 access token
 */
function getShopToken(shop) {
  const row = db.prepare('SELECT access_token FROM shopify_shops WHERE shop = ? AND uninstalled_at IS NULL').get(shop);
  return row ? row.access_token : null;
}

/**
 * 获取 shop 列表
 */
function getInstalledShops() {
  return db.prepare('SELECT shop, installed_at FROM shopify_shops WHERE uninstalled_at IS NULL ORDER BY installed_at DESC').all();
}

/**
 * 标记商店卸载
 */
function markUninstalled(shop) {
  db.prepare('UPDATE shopify_shops SET uninstalled_at = datetime("now") WHERE shop = ?').run(shop);
}

/**
 * 调用 Shopify Admin API
 */
async function shopifyApi(shop, path) {
  const token = getShopToken(shop);
  if (!token) throw new Error('Shop not installed');

  const resp = await fetch(`https://${shop}/admin/api/2024-01/${path}`, {
    headers: {
      'X-Shopify-Access-Token': token,
      'Content-Type': 'application/json'
    }
  });

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`Shopify API error: ${resp.status} ${err}`);
  }

  return resp.json();
}

/**
 * 获取产品列表
 */
async function getProducts(shop, limit = 10) {
  const data = await shopifyApi(shop, `products.json?limit=${limit}&fields=id,title,body_html,handle,vendor,product_type`);
  return data.products || [];
}

/**
 * 获取单个产品
 */
async function getProduct(shop, productId) {
  const data = await shopifyApi(shop, `products/${productId}.json`);
  return data.product;
}

module.exports = {
  verifyHmac,
  buildAuthUrl,
  exchangeToken,
  saveShopToken,
  getShopToken,
  getInstalledShops,
  markUninstalled,
  shopifyApi,
  getProducts,
  getProduct,
  SHOPIFY_API_KEY
};
