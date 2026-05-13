const express = require('express');
const router = express.Router();
const compliance = require('../services/compliance');
const auth = require('../services/auth');
const { optionalAuth, requireAuth } = require('../services/middleware');
const { EU_COUNTRIES, PRODUCT_CATEGORIES } = compliance;

// 获取支持的国家
router.get('/countries', (req, res) => {
  const countries = Object.entries(EU_COUNTRIES).map(([code, data]) => ({
    code, name: data.name, regulations: data.regulations
  }));
  res.json({ countries });
});

// 获取产品类别
router.get('/categories', (req, res) => {
  const categories = Object.entries(PRODUCT_CATEGORIES).map(([key, name]) => ({ key, name }));
  res.json({ categories });
});

// AI 扫描 Listing（需要登录，消耗额度）
router.post('/scan', optionalAuth, async (req, res) => {
  try {
    const { listing, country } = req.body;
    if (!listing) return res.status(400).json({ error: '请提供产品描述文案' });
    if (!country) return res.status(400).json({ error: '请选择目标国家' });

    // 已登录用户消耗额度
    if (req.user) {
      try { auth.consumeScanQuota(req.user.id); }
      catch (e) { return res.status(403).json({ error: e.message, quota_exceeded: true }); }
    }

    const quickRiskWords = compliance.quickRiskWordCheck(listing);
    const report = await compliance.scanListing(listing, country);

    // 保存扫描历史
    if (req.user) {
      try { auth.saveScanHistory(req.user.id, listing, country, report); } catch(e) {}
    }

    // 返回剩余额度
    const quota = req.user ? { scan_left: null, plan: 'free' } : null;
    if (req.user) {
      const u = auth.getUser(req.user.id);
      if (u) {
        quota.scan_left = Math.max(0, u.scan_limit - u.scan_used);
        quota.plan = u.plan;
      }
    }

    res.json({ quick_risk_words: quickRiskWords, report, quota });
  } catch (error) {
    console.error('扫描出错:', error.message);
    if (error.message.includes('API_KEY')) {
      res.status(500).json({ error: 'API 密钥未配置' });
    } else {
      res.status(500).json({ error: '扫描服务暂时不可用', detail: error.message });
    }
  }
});

// 批量扫描（需要登录）
router.post('/batch-scan', optionalAuth, async (req, res) => {
  try {
    const { listings, country } = req.body;
    if (!listings || !Array.isArray(listings) || listings.length === 0) {
      return res.status(400).json({ error: '请提供产品列表' });
    }
    if (!country) return res.status(400).json({ error: '请选择目标国家' });

    const results = [];
    for (let i = 0; i < listings.length; i++) {
      const listing = listings[i].trim();
      if (!listing) continue;
      const quickRiskWords = compliance.quickRiskWordCheck(listing);
      const report = await compliance.scanListing(listing, country);
      results.push({ index: i + 1, listing: listing.substring(0, 100), quick_risk_words: quickRiskWords, report });
    }

    res.json({ total: results.length, results });
  } catch (error) {
    console.error('批量扫描出错:', error.message);
    res.status(500).json({ error: '批量扫描服务暂时不可用' });
  }
});

// 对比分析（需要登录）
router.post('/compare', optionalAuth, async (req, res) => {
  try {
    const { original, modified, country } = req.body;
    if (!original || !modified) return res.status(400).json({ error: '请提供修改前后的文案' });
    if (!country) return res.status(400).json({ error: '请选择目标国家' });

    const [origReport, modReport] = await Promise.all([
      compliance.scanListing(original, country),
      compliance.scanListing(modified, country)
    ]);

    const origQuick = compliance.quickRiskWordCheck(original);
    const modQuick = compliance.quickRiskWordCheck(modified);

    res.json({
      original: { quick_risk_words: origQuick, report: origReport },
      modified: { quick_risk_words: modQuick, report: modReport },
      improvement: (origReport.risk_score || 0) - (modReport.risk_score || 0)
    });
  } catch (error) {
    console.error('对比分析出错:', error.message);
    res.status(500).json({ error: '对比分析服务暂时不可用' });
  }
});

// 生成合规清单
router.post('/checklist', optionalAuth, async (req, res) => {
  try {
    const { category, country } = req.body;
    if (!category || !country) return res.status(400).json({ error: '请提供产品类别和目标国家' });

    if (req.user) {
      try { auth.consumeChecklistQuota(req.user.id); }
      catch (e) { return res.status(403).json({ error: e.message, quota_exceeded: true }); }
    }

    const checklist = await compliance.generateChecklist(category, country);
    res.json(checklist);
  } catch (error) {
    console.error('生成合规清单出错:', error.message);
    res.status(500).json({ error: '服务暂时不可用' });
  }
});

module.exports = router;
