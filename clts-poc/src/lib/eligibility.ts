import type { ChildCase, Scheme } from '../store/types.ts'
import { schemeMatches } from './schemes.ts'

/** A mother or father is named, or the guardian is a parent. */
export function parentsAvailable(child: Pick<ChildCase, 'guardianRelation' | 'profile'>) {
  if (child.profile.fatherName.trim() || child.profile.motherName.trim()) return true
  return child.guardianRelation === 'mother' || child.guardianRelation === 'father'
}

/** The committee has placed the child in an institution, so care away from home is in force. */
export function inInstitution(child: Pick<ChildCase, 'cwc'>) {
  if (!child.cwc) return false
  return child.cwc.placement === 'cci' || child.cwc.finalOrderType === 'institutional'
}

export interface SchemeGate {
  open: boolean
  /** Set when a dependency closed the scheme. Empty when the child simply does not match the rule. */
  reasonKey: string | null
}

/**
 * Whether this scheme's form should open.
 * Age, sex, category, and income come from the scheme rule.
 * Parents, institution, and the school-versus-skill track close conflicting forms.
 */
export function schemeGate(scheme: Scheme, child: ChildCase): SchemeGate {
  if (scheme.id === 'rte' && child.age >= 14) {
    return { open: false, reasonKey: 'track.schoolClosed' }
  }
  if (scheme.id === 'skill' && child.age < 14) {
    return { open: false, reasonKey: null }
  }
  if (!schemeMatches(scheme, child)) return { open: false, reasonKey: null }
  if (scheme.id === 'parvarish' && parentsAvailable(child) && !inInstitution(child)) {
    return { open: false, reasonKey: 'track.parentsNoHostel' }
  }
  if (scheme.id === 'shatabdi' && !parentsAvailable(child)) {
    return { open: false, reasonKey: 'track.noFamily' }
  }
  return { open: true, reasonKey: null }
}
