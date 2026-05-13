import { germany } from './germany.mjs'

/** All supported countries keyed by ISO code */
export const countries = {
  DE: germany,
}

/** List all supported country codes */
export function supportedCountries() {
  return Object.entries(countries).map(([code, data]) => ({
    code,
    name: data.countryName,
    nameLocal: data.countryNameLocal,
    language: data.language,
    currency: data.currency,
  }))
}

/** Get rules for a specific country and optional policy type */
export function getRules(countryCode, policyType) {
  const country = countries[countryCode]
  if (!country) throw new Error(`Unsupported country: ${countryCode}`)

  let rules = country.rules
  if (policyType) {
    rules = rules.filter((r) => r.policyType === policyType)
  }
  return rules
}

/** Get rules by severity level */
export function getRulesBySeverity(countryCode, severity) {
  const country = countries[countryCode]
  if (!country) throw new Error(`Unsupported country: ${countryCode}`)
  return country.rules.filter((r) => r.severity === severity)
}
