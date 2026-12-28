import { todayISO } from '../lib/format.ts'
import casesJson from '../data/cases.json'
import registers from '../data/registers.json'
import type { ChildCase, CompensationStatus, FollowUpVisit, ProsecutionStage, RehabEntry, RescueAgency } from './types.ts'
import { schemeGate } from '../lib/eligibility.ts'
import { schemes } from '../lib/schemes.ts'
import { COMPENSATION_SCHEME, finalOrderFor, withRecords } from './records.ts'
import { stageAfterOrder } from './workflow.ts'

function blankRehab(schemeId: string, recommended: boolean): RehabEntry {
  return {
    schemeId,
    recommended,
    enrolled: false,
    sanctionNote: '',
    sanctionNoteHi: '',
    sanctionFile: '',
    dbtStatus: 'pending',
    completed: false,
    completedOn: '',
  }
}

export function hydrateCase(input: ChildCase): ChildCase {
  const childCase: ChildCase = {
    ...input,
    acts: input.acts ?? [],
    legalEvents: (input.legalEvents ?? []).map((event) => ({ ...event, fileName: event.fileName ?? '' })),
    photoFileName: input.photoFileName ?? '',
    photoDataUrl: input.photoDataUrl ?? '',
    capturedAt: input.capturedAt ?? '',
    memoFileName: input.memoFileName ?? '',
    firFileName: input.firFileName ?? '',
    rehab: input.rehab ?? [],
    cciNotes: input.cciNotes ?? [],
    returnReason: input.returnReason ?? '',
    firNo: input.firNo ?? '',
    prosecutionStage: input.prosecutionStage ?? defaultProsecution(input),
    compensationStatus: input.compensationStatus ?? defaultCompensation(input),
    compensationNotice: input.compensationNotice ?? { no: '', date: noticeDate(input) },
    statusSince: input.statusSince ?? input.updatedAt,
    closure: input.closure ?? null,
    followUps: input.followUps ?? earlierNote(input),
    recommendations: input.recommendations ?? [],
    workLog: input.workLog ?? [],
    changes: input.changes ?? [],
    rescueAgencies: input.rescueAgencies ?? oneAgency(input),
    links: input.links ?? startingLinks(input.id),
    rescuePlaceHi: input.rescuePlaceHi ?? '',
    natureOfWorkHi: input.natureOfWorkHi ?? '',
    geoLabelHi: input.geoLabelHi ?? '',
    nameHi: input.nameHi ?? '',
    producedOn: input.producedOn ?? '',
    // Earlier records kept only the production date, which was also the day the child was referred.
    referral: input.referral ?? { districtId: input.transfers?.[0]?.fromDistrictId ?? input.districtId, date: input.producedOn ?? '' },
    // These were once kept with the labour department's funds and wages.
    lawSections: input.lawSections ?? (input.relief as { ipcSections?: string } | undefined)?.ipcSections ?? '',
    otherLaws: input.otherLaws ?? (input.relief as { otherLaws?: string } | undefined)?.otherLaws ?? '',
    cwc: input.cwc ?? null,
    admission: input.admission ?? null,
    failureReview: input.failureReview ?? null,
    demoLead: Boolean(input.demoLead),
    source: input.source ?? 'manual',
    ...withRecords(input),
  }
  // A photograph, or the reason there is none, was not asked before.
  if (childCase.status !== 'draft' && !childCase.photoDataUrl && !childCase.photoFileName && input.profile?.photoReason === undefined) {
    childCase.profile = { ...childCase.profile, photoReason: 'older' }
  }
  if (childCase.cwc && !childCase.cwc.finalOrderType) {
    childCase.cwc = { ...childCase.cwc, finalOrderType: finalOrderFor(childCase.cwc.placement) }
  }

  // Transfers used to be stored as "with parents".
  if (childCase.cwc?.finalOrderType === 'transferred' && childCase.cwc.placement === 'parent') {
    childCase.cwc = { ...childCase.cwc, placement: 'transfer' }
  }

  // Orders did not name the institution before; the district's children's home stands in.
  if (childCase.cwc?.placement === 'cci' && !childCase.cwc.institutionId) {
    childCase.cwc = { ...childCase.cwc, institutionId: `cci-${childCase.districtId}` }
  }

  // Interim orders did not name the institution before either.
  if (childCase.production.interimOrder === 'cci_interim' && !childCase.production.institutionId) {
    childCase.production = { ...childCase.production, institutionId: `cci-${childCase.districtId}` }
  }

  // The report used to be a file on the order, or on a transfer.
  if (!childCase.sir.fileName) {
    const old = [input.cwc, ...(input.transfers ?? [])] as Array<{ sirFileName?: string } | null>
    childCase.sir = { ...childCase.sir, fileName: old.map((item) => item?.sirFileName).filter(Boolean).at(-1) ?? '' }
  }

  childCase.rehab = schemes.map((scheme) => {
    const previous = childCase.rehab.find((entry) => entry.schemeId === scheme.id)
    const recommended = schemeGate(scheme, childCase).open
    if (!previous) return blankRehab(scheme.id, recommended)
    // Before benefits had a completed status, money in the child's account was the end of the matter.
    return { ...blankRehab(scheme.id, recommended), ...previous, completed: previous.completed ?? (previous.enrolled && previous.dbtStatus === 'credited'), recommended }
  })
  delete (childCase as { rescueAgency?: string }).rescueAgency
  // The old text now lives in the list of visits.
  delete (childCase as { reintegration?: string }).reintegration
  delete (childCase as { reintegrationHi?: string }).reintegrationHi
  // The compensation scheme is not filled separately: it always repeats the compensation record.
  childCase.rehab = childCase.rehab.map((entry) =>
    entry.schemeId === COMPENSATION_SCHEME
      ? {
          ...entry,
          enrolled: childCase.compensationStatus !== 'not_due',
          dbtStatus: childCase.compensationStatus === 'paid' ? 'credited' : childCase.compensationStatus === 'recovered' ? 'processing' : 'pending',
          completed: childCase.compensationStatus === 'paid',
          sanctionNote: childCase.compensationNotice.no || entry.sanctionNote,
          sanctionNoteHi: childCase.compensationNotice.no || entry.sanctionNoteHi,
        }
      : entry,
  )

  // The record locks when the committee verifies it, not when it is sent.
  childCase.locked = !['draft', 'registered', 'forwarded_locked'].includes(childCase.status)
  // A visit saved before departments enrolled still starts long-term tracking.
  childCase.status = stageAfterOrder(childCase)
  return childCase
}

/** Only one rescuer could be chosen before. */
function oneAgency(input: ChildCase): RescueAgency[] {
  const { rescueAgency } = input as { rescueAgency?: RescueAgency }
  return rescueAgency && rescueAgency !== 'unknown' ? [rescueAgency] : []
}

/** The registers name the children of the starting records; from then on the link is kept with the child. */
function startingLinks(caseId: string) {
  return [...registers.middlemen, ...registers.ngos].filter((item) => item.caseIds.includes(caseId)).map((item) => item.id)
}

/** Follow-up was one text box that each new note replaced. What it held becomes the first entry. */
function earlierNote(input: ChildCase): FollowUpVisit[] {
  const old = input as { reintegration?: string; reintegrationHi?: string }
  if (!old.reintegration?.trim()) return []
  const date = (input.closure?.date || input.updatedAt || '').slice(0, 10)
  return [{ id: `visit-earlier-${input.id}`, date, kind: 'earlier', livingWith: '', note: old.reintegration, noteHi: old.reintegrationHi ?? '', nextDate: '', byUserId: '' }]
}

function defaultProsecution(input: ChildCase): ProsecutionStage {
  const titles = (input.legalEvents ?? []).map((event) => event.title.toLowerCase())
  if (titles.some((title) => title.includes('charge'))) return 'chargesheet'
  return input.firNo ? 'fir' : 'not_started'
}

function defaultCompensation(input: ChildCase): CompensationStatus {
  const titles = (input.legalEvents ?? []).map((event) => event.title.toLowerCase())
  return titles.some((title) => title.includes('compensation')) ? 'notice_issued' : 'not_due'
}

function noticeDate(input: ChildCase) {
  return (input.legalEvents ?? []).find((event) => event.title.toLowerCase().includes('compensation'))?.date ?? ''
}

export function freshCases() {
  const today = todayISO()
  return (structuredClone(casesJson) as unknown as ChildCase[]).map((item) =>
    hydrateCase(
      // The child of the main demo was rescued today, so that the 24-hour clock can be shown running.
      item.demoLead
        ? { ...item, rescueDate: today, referral: { districtId: item.districtId, date: today }, legalEvents: item.legalEvents.map((event) => ({ ...event, date: today })), updatedAt: new Date().toISOString() }
        : item,
    ),
  )
}
