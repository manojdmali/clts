import schemesJson from '../data/schemes.json'
import type { ChildCase, Scheme } from '../store/types.ts'

export const schemes = schemesJson as Scheme[]

export function schemeMatches(
  scheme: Scheme,
  child: Pick<ChildCase, 'age' | 'gender' | 'caste' | 'familyIncome'>,
) {
  const rule = scheme.rule
  if (rule.maxAge != null && child.age > rule.maxAge) return false
  if (rule.minAge != null && child.age < rule.minAge) return false
  if (rule.genders && !rule.genders.includes(child.gender)) return false
  if (rule.castes && !rule.castes.includes(child.caste)) return false
  if (rule.maxIncome != null && child.familyIncome > rule.maxIncome) return false
  return true
}

export function schemeById(id: string) {
  return schemes.find((scheme) => scheme.id === id)
}
