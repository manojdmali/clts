// Finds earlier records that may be the same child, so a repeat rescue is linked and not registered as a new child.

import type { ChildCase, ChildProfile } from '../store/types.ts'

export interface ChildClues {
  id?: string
  name: string
  dob: string
  age: number
  rescueDate: string
  districtId: string
  aadhaarLast4: string
  guardianName: string
  guardianPhone: string
  profile: Pick<ChildProfile, 'fatherName' | 'motherName'>
}

/** One spelling for common variants: Geeta/Gita, Pooja/Puja, Vikash/Wikash. */
function words(name: string) {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\s]/gu, ' ')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/([a-z])\1+/g, '$1')
    .split(/\s+/)
    .filter(Boolean)
}

/** Equal, or one letter added, dropped or changed in a longer word. */
function closeWord(a: string, b: string) {
  if (a === b) return true
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1
  const [restA, restB] = [a.slice(i), b.slice(i)]
  return restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1)
}

export function closeName(a: string, b: string) {
  const [x, y] = [words(a), words(b)]
  if (!x.length || !y.length || !closeWord(x[0], y[0])) return false
  // A missing surname does not rule the child out.
  return x.length === 1 || y.length === 1 || closeWord(x[x.length - 1], y[y.length - 1])
}

function birthYear(child: Pick<ChildClues, 'dob' | 'age' | 'rescueDate'>) {
  if (child.dob) return Number(child.dob.slice(0, 4))
  if (!child.age) return null
  return Number((child.rescueDate || new Date().toISOString()).slice(0, 4)) - child.age
}

export function findEarlier(child: ChildClues, cases: ChildCase[]): ChildCase[] {
  if (child.name.trim().length < 2) return []
  const year = birthYear(child)
  const parents = [child.guardianName, child.profile.fatherName, child.profile.motherName].filter((item) => item.trim())
  return cases
    .filter((item) => {
      if (item.id === child.id) return false
      const name = closeName(child.name, item.name) || closeName(child.name, item.nameHi)
      const phone = Boolean(child.guardianPhone) && child.guardianPhone === item.guardianPhone
      const aadhaar = Boolean(child.aadhaarLast4) && child.aadhaarLast4 === item.aadhaarLast4
      if (!name) return phone && aadhaar
      if (phone || aadhaar || (child.dob && child.dob === item.dob)) return true
      const other = birthYear(item)
      if (year == null || other == null || Math.abs(year - other) > 1) return false
      const itemParents = [item.guardianName, item.profile.fatherName, item.profile.motherName]
      return item.districtId === child.districtId || parents.some((parent) => itemParents.some((candidate) => candidate && closeName(parent, candidate)))
    })
    .sort((a, b) => b.rescueDate.localeCompare(a.rescueDate))
}

/** The earlier record the system keeps: a sure match first, otherwise the closest earlier rescue. */
export function autoEarlier(child: ChildClues, cases: ChildCase[]): ChildCase | undefined {
  const sure = sameChild(child, cases)
  if (sure) return sure
  return findEarlier(child, cases).find((item) => item.status !== 'draft' && (!child.rescueDate || item.rescueDate < child.rescueDate))
}

export function sameChild(child: ChildClues, cases: ChildCase[]): ChildCase | undefined {
  const sure = findEarlier(child, cases).filter(
    (item) =>
      item.status !== 'draft' &&
      (!child.rescueDate || item.rescueDate <= child.rescueDate) &&
      ((child.dob && child.dob === item.dob) || (child.guardianPhone && child.guardianPhone === item.guardianPhone) || (child.aadhaarLast4 && child.aadhaarLast4 === item.aadhaarLast4)),
  )
  return new Set(sure.map((item) => item.childId)).size === 1 ? sure[0] : undefined
}
