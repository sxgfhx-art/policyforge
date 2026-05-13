const auth = require('./auth');

/**
 * 认证中间件 - 验证 JWT Token
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: '请先登录' });
  }

  const token = authHeader.split(' ')[1];
  const decoded = auth.verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: '登录已过期，请重新登录' });
  }

  req.user = decoded;
  next();
}

/**
 * 可选认证 - 有 token 就解析用户，没有也不阻止
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    const decoded = auth.verifyToken(token);
    if (decoded) req.user = decoded;
  }
  next();
}

module.exports = { requireAuth, optionalAuth };
