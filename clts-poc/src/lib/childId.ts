// The Child ID: state, system, district, sub-district, year, running number. Example: BR-CLTS-GAYA-TEK-2026-00041.
// The running number is unique in the whole state, so a record is found by it even if a place code is misread.

import { blocks, districtById } from '../data/masters.ts'
import type { AuditEntry, ChildCase } from '../store/types.ts'

/** Districts whose first four letters are the same. */
const DISTRICT_CODES: Record<string, string> = { madhubani: 'MDHB', madhepura: 'MDHP' }

const letters = (text: string) => text.toUpperCase().replace(/[^A-Z ]/g, '').trim()

function short(name: string, size: number) {
  const words = letters(name).split(/\s+/)
  return (words.length > 1 ? words[0].slice(0, 1) + words.slice(1).join('') : words[0]).slice(0, size)
}

/** Four letters: GAYA, PATN, ECHA (East Champaran). */
export const districtCode = (districtId: string) => DISTRICT_CODES[districtId] ?? short(districtById(districtId)?.name ?? districtId, 4)

/** Three letters: TEK (Tekari), BGA (Bodh Gaya); the headquarters sub-district is SDR (Sadar). */
export function blockCode(blockId: string) {
  // A name typed by hand gives its own letters.
  const name = blocks.find((item) => item.id === blockId)?.name ?? blockId
  return /\bsadar$/i.test(name) ? 'SDR' : short(name, 3)
}

/** A draft without a sub-district leaves that part out; it is added when the sub-district is chosen. */
export function makeChildId(districtId: string, blockId: string, year: string, serial: string) {
  return ['BR-CLTS', districtCode(districtId), blockCode(blockId), year, serial].filter(Boolean).join('-')
}

const PARTS = /^BR-CLTS-(?:[A-Z]+-)*(\d{4})-(\d+)$/
const OLD = /^BR-CLTS-\d{4}-\d+$/

export function idParts(childId: string) {
  const found = PARTS.exec(childId.trim().toUpperCase())
  return found ? { year: found[1], serial: found[2] } : null
}

/** The same ID with the place codes of where the child was rescued. */
export function placeChildId(childId: string, districtId: string, blockId: string) {
  const parts = idParts(childId)
  return parts ? makeChildId(districtId, blockId, parts.year, parts.serial) : childId
}

/** Cards printed before the place codes still open the right record. */
export function matchesChildId(childId: string, typed: string) {
  const value = typed.trim().toUpperCase()
  if (childId === value) return true
  const a = idParts(childId)
  const b = OLD.test(value) ? idParts(value) : null
  return Boolean(a && b && a.year === b.year && a.serial === b.serial)
}

/** Records saved in a browser before the place codes existed get them once. */
export function upgradeChildIds(cases: ChildCase[], audit: AuditEntry[]) {
  const renamed = new Map(
    cases.filter((item) => OLD.test(item.childId)).map((item) => [item.childId, placeChildId(item.childId, item.transfers?.[0]?.fromDistrictId ?? item.districtId, item.blockId)]),
  )
  if (renamed.size === 0) return { cases, audit }
  const now = (id: string) => renamed.get(id) ?? id
  return {
    cases: cases.map((item) => ({
      ...item,
      childId: now(item.childId),
      profile: item.profile ? { ...item.profile, previousChildId: now(item.profile.previousChildId ?? '') } : item.profile,
    })),
    audit: audit.map((item) => (item.summaryParams?.childId ? { ...item, summaryParams: { ...item.summaryParams, childId: now(item.summaryParams.childId) } } : item)),
  }
}
