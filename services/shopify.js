/**
 * Shopify 服务 - OAuth、产品获取、认证
 */
const crypto = require('crypto');
const db = require('./db');

// JSON-based shop storage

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
  const list = db.shops();
  const existing = list.find(s => s.shop === shop);
  if (existing) {
    existing.access_token = accessToken;
    existing.scope = scope;
    existing.installed_at = new Date().toISOString();
    existing.uninstalled_at = null;
  } else {
    list.push({ id: db.nextId(list), shop, access_token: accessToken, scope, installed_at: new Date().toISOString(), uninstalled_at: null });
  }
  db.saveShops();
}

function getShopToken(shop) {
  const s = db.shops().find(s => s.shop === shop && !s.uninstalled_at);
  return s ? s.access_token : null;
}

function getInstalledShops() {
  return db.shops().filter(s => !s.uninstalled_at).sort((a, b) => new Date(b.installed_at) - new Date(a.installed_at));
}

function markUninstalled(shop) {
  const list = db.shops();
  const s = list.find(s => s.shop === shop);
  if (s) { s.uninstalled_at = new Date().toISOString(); db.saveShops(); }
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
