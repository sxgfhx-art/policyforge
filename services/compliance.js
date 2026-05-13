const OpenAI = require('openai');

// 欧洲各国合规规则库（参考数据）
const EU_COUNTRIES = {
  'DE': { name: '德国', regulations: ['包装法 (VerpackG)', '电气电子设备法 (ElektroG)', '电池法 (BattG)', 'WEEE注册'] },
  'FR': { name: '法国', regulations: ['EPR (生产者延伸责任)', '包装回收', 'Triman标志', '电池回收'] },
  'IT': { name: '意大利', regulations: ['RAEE (WEEE)', '包装合规', '电池标签'] },
  'ES': { name: '西班牙', regulations: ['RAEE (WEEE)', '包装合规', '电池管理'] },
  'GB': { name: '英国', regulations: ['UKCA标志', 'WEEE注册', '包装法', '电池法规'] },
  'NL': { name: '荷兰', regulations: ['包装法', 'WEEE注册', '电池法规'] }
};

// 产品类别
const PRODUCT_CATEGORIES = {
  'electronics': '电子产品',
  'toys': '玩具',
  'cosmetics': '化妆品/护肤品',
  'textiles': '服装/纺织品',
  'food': '食品/保健品',
  'home': '家居用品',
  'pet': '宠物用品',
  'sports': '运动户外'
};

// 欧盟禁用语/敏感词列表
const RESTRICTED_TERMS = {
  medical: ['cure', 'treat', 'heal', 'prevent disease', 'therapeutic', 'medicinal', 'remedy', 'diagnose'],
  cosmetic: ['hypoallergenic', 'anti-aging', 'detox', 'nutritious', 'revitalize'],
  general: ['organic (without cert)', 'eco-friendly (without cert)', 'biodegradable (without cert)', 'natural (without cert)', '100% safe'],
};

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const baseURL = process.env.ANTHROPIC_BASE_URL;
  if (!apiKey || apiKey === 'your-api-key-here') {
    throw new Error('请先设置 ANTHROPIC_API_KEY 环境变量');
  }
  return new OpenAI({ apiKey, baseURL: baseURL || undefined });
}

function getModel() {
  return process.env.ANTHROPIC_MODEL || 'deepseek-ai/DeepSeek-V4-Flash';
}

/**
 * 调用 AI 完成聊天
 */
async function aiComplete(systemPrompt, userPrompt, maxTokens = 2000) {
  const client = getClient();
  const response = await client.chat.completions.create({
    model: getModel(),
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ]
  });
  return response.choices[0].message.content;
}

/**
 * 尝试从文本中提取并解析 JSON
 */
function extractJSON(text) {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[0]);
    } catch (e) {
      return null;
    }
  }
  return null;
}

/**
 * 扫描产品 Listing 的合规风险
 */
async function scanListing(listingText, country) {
  const countryInfo = EU_COUNTRIES[country] || EU_COUNTRIES['DE'];

  const systemPrompt = '你是一个欧盟电商合规专家。严格按用户要求的 JSON 格式输出，不要添加额外说明。';

  const userPrompt = `请分析以下产品描述，针对 ${countryInfo.name} 市场进行合规审查。

## 检查方面
1. **禁用/限制词汇**：检查是否有欧盟禁用营销用语（如医疗功效声明、虚假环保声明等）
2. **标签要求**：检查是否需要 CE/WEEE/Triman 等标志
3. **声明合规**：检查是否有未经认证的声明（"有机""环保""天然"等）
4. **语言要求**：评估是否符合当地语言要求
5. **退货政策**：检查是否符合欧盟14天退货权规定

## 产品描述
"""
${listingText}
"""

## 请直接输出以下 JSON（不要包含 markdown 代码块标记）：
{
  "overall_risk": "high|medium|low",
  "risk_score": 0-100,
  "summary": "简要总结",
  "issues": [
    {
      "type": "禁用语|标签缺失|声明问题|语言问题|政策问题",
      "severity": "high|medium|low",
      "content": "具体问题描述",
      "suggestion": "修改建议",
      "legal_basis": "相关法规依据"
    }
  ],
  "positive_feedback": "做得好的地方",
  "action_items": ["建议1", "建议2", "建议3"],
  "country_regulations": ["该国家相关法规列表"]
}`;

  const text = await aiComplete(systemPrompt, userPrompt, 2500);
  const data = extractJSON(text);
  if (data) return data;

  return {
    overall_risk: "unknown",
    risk_score: 50,
    summary: text,
    issues: []
  };
}

/**
 * 生成合规清单
 */
async function generateChecklist(category, country) {
  const countryInfo = EU_COUNTRIES[country] || EU_COUNTRIES['DE'];
  const categoryName = PRODUCT_CATEGORIES[category] || category;

  const systemPrompt = '你是一个欧盟电商合规专家。严格按用户要求的 JSON 格式输出，不要添加额外说明。';

  const userPrompt = `请为以下产品生成详细的合规清单。

## 产品类别
${categoryName}

## 目标市场
${countryInfo.name}

## 请直接输出以下 JSON（不要包含 markdown 代码块标记）：
{
  "country": "${countryInfo.name}",
  "product_category": "${categoryName}",
  "overview": "该国该品类的合规要求概述",
  "checklist": [
    {
      "step": "步骤编号",
      "category": "注册|标签|包装|文档|其他",
      "title": "事项名称",
      "description": "详细说明",
      "estimated_cost": "预估费用",
      "estimated_time": "预计办理时间",
      "required": true,
      "official_site": "相关官方网站"
    }
  ],
  "warning_terms": ["在该国家需要避免的用语"],
  "tips": ["实用建议"],
  "references": ["参考法规名称"]
}`;

  const text = await aiComplete(systemPrompt, userPrompt, 3000);
  const data = extractJSON(text);
  if (data) return data;

  return {
    country: countryInfo.name,
    product_category: categoryName,
    overview: text,
    checklist: []
  };
}

/**
 * 快速检测文案中的可疑词汇
 */
function quickRiskWordCheck(text) {
  const lower = text.toLowerCase();
  const found = [];

  for (const [group, terms] of Object.entries(RESTRICTED_TERMS)) {
    for (const term of terms) {
      if (lower.includes(term)) {
        found.push({ term, group, severity: group === 'medical' ? 'high' : 'medium' });
      }
    }
  }

  return found;
}

module.exports = {
  scanListing,
  generateChecklist,
  quickRiskWordCheck,
  EU_COUNTRIES,
  PRODUCT_CATEGORIES
};
