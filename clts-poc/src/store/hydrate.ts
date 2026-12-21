import casesJson from '../data/cases.json'
import type { ChildCase, CompensationStatus, ProsecutionStage, RehabEntry } from './types.ts'
import { schemeGate } from '../lib/eligibility.ts'
import { schemes } from '../lib/schemes.ts'
import { finalOrderFor, withRecords } from './records.ts'

function blankRehab(schemeId: string, recommended: boolean): RehabEntry {
  return {
    schemeId,
    recommended,
    enrolled: false,
    sanctionNote: '',
    sanctionNoteHi: '',
    sanctionFile: '',
    dbtStatus: 'pending',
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
    closure: input.closure ?? null,
    reintegration: input.reintegration ?? '',
    reintegrationHi: input.reintegrationHi ?? '',
    rescuePlaceHi: input.rescuePlaceHi ?? '',
    natureOfWorkHi: input.natureOfWorkHi ?? '',
    geoLabelHi: input.geoLabelHi ?? '',
    nameHi: input.nameHi ?? '',
    producedOn: input.producedOn ?? '',
    cwc: input.cwc ?? null,
    demoLead: Boolean(input.demoLead),
    source: input.source ?? 'manual',
    ...withRecords(input),
  }
  if (childCase.cwc && !childCase.cwc.finalOrderType) {
    childCase.cwc = { ...childCase.cwc, finalOrderType: finalOrderFor(childCase.cwc.placement) }
  }

  childCase.rehab = schemes.map((scheme) => {
    const previous = childCase.rehab.find((entry) => entry.schemeId === scheme.id)
    const recommended = schemeGate(scheme, childCase).open
    if (!previous) return blankRehab(scheme.id, recommended)
    return { ...blankRehab(scheme.id, recommended), ...previous, recommended }
  })

  childCase.locked = childCase.status !== 'draft' && childCase.status !== 'registered'
  return childCase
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

export function freshCases() {
  return (structuredClone(casesJson) as unknown as ChildCase[]).map(hydrateCase)
}
