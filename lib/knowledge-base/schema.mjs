/**
 * Legal rule schema for the policy compliance knowledge base.
 * Each country has a set of rules organized by policy type.
 */
export const RuleSchema = {
  type: 'object',
  required: ['rules'],
  properties: {
    country: { type: 'string', description: 'ISO 3166-1 alpha-2 country code' },
    countryName: { type: 'string', description: 'Display name in English' },
    countryNameLocal: { type: 'string', description: 'Display name in local language' },
    language: { type: 'string', description: 'Primary language for policy text' },
    currency: { type: 'string', description: 'ISO 4217 currency code' },
    rules: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'policyType', 'requirement', 'severity'],
        properties: {
          id: { type: 'string', description: 'Unique rule identifier' },
          policyType: {
            type: 'string',
            enum: ['return_refund', 'shipping', 'privacy', 'terms', 'warranty'],
          },
          requirement: { type: 'string', description: 'The legal requirement text' },
          severity: { type: 'string', enum: ['error', 'warning', 'info'] },
          /**
           * error   = Must comply, legal violation if not met
           * warning = Strongly recommended, may face disputes
           * info    = Best practice
           */
          legalCitation: { type: 'string', description: 'Reference to the law (e.g. BGB §355)' },
          legalCitationUrl: { type: 'string', description: 'Optional URL to the law text' },
          appliesIf: { type: 'string', description: 'Condition under which this rule applies' },
          check: {
            type: 'object',
            description: 'How to check a policy against this rule',
            properties: {
              type: { type: 'string', enum: ['keyword', 'semantic', 'numeric', 'boolean'] },
              keywords: {
                type: 'array',
                items: { type: 'string' },
                description: 'Keywords to look for in the policy text',
              },
              minDays: { type: 'number' },
              maxDays: { type: 'number' },
            },
          },
          defaultClause: {
            type: 'object',
            description: 'Suggested compliant wording in English and local language',
            properties: {
              en: { type: 'string' },
              local: { type: 'string' },
            },
          },
          exceptions: {
            type: 'array',
            items: { type: 'string' },
            description: 'Exceptions or special cases',
          },
        },
      },
    },
  },
}
