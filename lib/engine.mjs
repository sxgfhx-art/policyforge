/**
 * PolicyForge Engine
 *
 * Pipeline:
 *   userPolicy (string) → parsePolicy() → policyElements
 *   policyElements + countryRules → checkCompliance() → complianceIssues
 *   policyElements + countryRules → generatePolicy() → compliantPolicy
 */
import { getRules } from './knowledge-base/index.mjs'

/**
 * Parse a user policy into structured elements.
 * Uses keyword + pattern matching (reliable for structured policies).
 */
export function parsePolicy(policyText) {
  const elements = []

  // Helper: extract a section between headers
  function extractSection(headers) {
    for (const h of headers) {
      const pattern = new RegExp(
        `(?:${h})[\\s\\S]*?(?=\\n#{1,3}|\\n---|\\n\\*\\*|$)`,
        'i'
      )
      const match = policyText.match(pattern)
      if (match) {
        const text = match[0].trim()
        // Extract numerical values
        const daysMatch = text.match(/(\d+)\s*(天|日|days?|Tage)/i)
        const days = daysMatch ? parseInt(daysMatch[1]) : null
        const percentMatch = text.match(/(\d+)%\s*(restocking|补货费|Wiederaufbereitung)/i)
        const restockingFee = percentMatch ? parseInt(percentMatch[1]) : null

        elements.push({ section: h, text, days, restockingFee })
        return true
      }
    }
    return false
  }

  // Extract common policy sections
  extractSection([
    '[Rr]eturn.*[Pp]olic',
    '[Rr]etourenpolitik',
    '[Rückr]ücksendung',
    '退换货政策',
    '退货政策',
  ])
  extractSection(['[Rr]efund.*[Pp]olic', '[Rr]ückerstattung', '退款政策', '退款说明'])
  extractSection(['[Ss]hipping.*[Pp]olic', '[Vv]ersand', '运费政策', '配送说明'])
  extractSection(['[Ww]arrant', '[Gg]ewährleistung', '[Gg]arantie', '保修政策', '质保说明'])

  return elements
}

/**
 * Check a parsed policy against a country's legal rules.
 * Returns issues (non-compliant items) and warnings.
 */
export function checkCompliance(policyElements, countryCode, policyType = 'return_refund') {
  const rules = getRules(countryCode, policyType)
  const issues = []

  for (const rule of rules) {
    const matched = policyElements.find((e) => {
      // Check if the section has relevant keywords
      return rule.check.keywords.some((kw) => {
        if (rule.check.type === 'keyword') {
          return e.text.toLowerCase().includes(kw.toLowerCase())
        }
        // For numeric checks (e.g. days)
        if (rule.check.type === 'numeric') {
          return e.days !== null
        }
        return false
      })
    })

    if (!matched) {
      issues.push({
        ruleId: rule.id,
        severity: rule.severity,
        message: `Missing: ${rule.requirement.substring(0, 60)}...`,
        legalCitation: rule.legalCitation,
        defaultClause: rule.defaultClause,
      })
      continue
    }

    // Additional check for day-related rules
    if (rule.check.minDays || rule.check.maxDays) {
      const min = rule.check.minDays || 0
      const max = rule.check.maxDays || Infinity
      if (matched.days < min || matched.days > max) {
        issues.push({
          ruleId: rule.id,
          severity: rule.severity,
          message: `Days mismatch: found ${matched.days}, expected ${min}-${max}`,
          legalCitation: rule.legalCitation,
          defaultClause: rule.defaultClause,
        })
      }
    }
  }

  return issues
}

/**
 * Generate a compliant policy for a target country.
 * Merges the user's intent with the country's legal requirements.
 */
export function generatePolicy(userPolicy, countryCode, policyType = 'return_refund') {
  const rules = getRules(countryCode, policyType)
  const elements = parsePolicy(userPolicy)
  const issues = checkCompliance(elements, countryCode, policyType)

  // Build the compliant policy text
  const lines = []
  const countryName = getCountryName(countryCode)

  lines.push(`# Return & Refund Policy — ${countryName}`)
  lines.push('')
  lines.push(
    `This policy applies to customers purchasing from our online store in ${countryName}.`
  )
  lines.push(
    `It has been adapted to comply with local consumer protection laws.`
  )
  lines.push('')

  // 1. Withdrawal right
  const withdrawalRule = rules.find((r) => r.id?.includes('RR-001'))
  if (withdrawalRule) {
    lines.push('## Right of Withdrawal')
    lines.push('')
    lines.push(withdrawalRule.defaultClause.local)
    lines.push('')
    lines.push(`*Legal basis: ${withdrawalRule.legalCitation}*`)
    lines.push('')
  }

  // 2. Withdrawal period
  const periodRule = rules.find((r) => r.id?.includes('RR-002'))
  if (periodRule) {
    lines.push('## Withdrawal Period')
    lines.push('')
    lines.push(periodRule.defaultClause.local)
    lines.push('')
    lines.push(`*Legal basis: ${periodRule.legalCitation}*`)
    lines.push('')
  }

  // 3. Refund terms
  const refundRule = rules.find((r) => r.id?.includes('RR-003'))
  if (refundRule) {
    lines.push('## Refund Terms')
    lines.push('')
    lines.push(refundRule.defaultClause.local)
    lines.push('')
    lines.push(`*Legal basis: ${refundRule.legalCitation}*`)
    lines.push('')
  }

  // 4. Return shipping
  const shippingRule = rules.find((r) => r.id?.includes('RR-004') || r.id?.includes('RR-005'))
  if (shippingRule) {
    lines.push('## Return Shipping Costs')
    lines.push('')
    lines.push(shippingRule.defaultClause.local)
    lines.push('')
    lines.push(`*Legal basis: ${shippingRule.legalCitation}*`)
    lines.push('')
  }

  // 5. English version for reference
  lines.push('---')
  lines.push('')
  lines.push('## English Reference Translation')
  lines.push('')
  const enRules = rules.filter((r) => r.defaultClause?.en)
  for (const r of enRules) {
    lines.push(`**${r.legalCitation}**`)
    lines.push('')
    lines.push(r.defaultClause.en)
    lines.push('')
  }

  // 6. Compliance notes
  if (issues.length > 0) {
    lines.push('---')
    lines.push('')
    lines.push('## Compliance Notes')
    lines.push('')
    lines.push('The following issues were found in your original policy:')
    lines.push('')
    for (const issue of issues) {
      const tag = issue.severity === 'error' ? '🚫' : issue.severity === 'warning' ? '⚠️' : 'ℹ️'
      lines.push(`- ${tag} **${issue.severity.toUpperCase()}**: ${issue.message}`)
      lines.push(`  - Reference: ${issue.legalCitation}`)
    }
  }

  return {
    policyText: lines.join('\n'),
    issues,
    countryCode,
    policyType,
    generatedAt: new Date().toISOString(),
  }
}

function getCountryName(code) {
  const names = { DE: 'Germany (Deutschland)' }
  return names[code] || code
}
