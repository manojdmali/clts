// Case panels for the screens of the earlier Bihar CLTS (cpmis.org) that the new system keeps:
// labour-department relief and compliance with the CM Relief Fund, production before the
// committee with its preliminary order, and the social investigation report (SIR).

import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { laterDateProblem } from '../../lib/dates.ts'
import { formatDate, formatMoney, todayISO } from '../../lib/format.ts'
import { institutionLabel } from '../../data/masters.ts'
import { BANK_ACCOUNT } from '../../data/memoScan.ts'
import { homeAddress } from '../../lib/address.ts'
import { useStore } from '../../store/Store.tsx'
import {
  INTERIM_ORDERS,
  PRODUCED_BY,
  RELIEF,
  SCHOOL_STATUSES,
  SIR_PARTS,
  isOutsideState,
  sirProgress,
  type SirPart,
} from '../../store/records.ts'
import type { ChildCase, InterimOrder, Locale, LrdRelief, ProducedBy, ProductionOrder, SchoolStatus, SirOfficer, SirRecord, User } from '../../store/types.ts'
import { Button, DetailGrid, Field, FileField, SelectInput, TextArea, TextInput } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'

const LABOUR_ROLES = ['leo', 'ls', 'lc']
const PRODUCTION_ROLES = ['cwc']
const SIR_ROLES = ['dcpu']
const SIR_OFFICERS: SirOfficer[] = ['probation', 'cwo', 'social_worker']

export const canEditRelief = (user: User, childCase: ChildCase) =>
  LABOUR_ROLES.includes(user.role) && childCase.status !== 'draft' && childCase.status !== 'closed'
export const canEditProduction = (user: User, childCase: ChildCase) =>
  PRODUCTION_ROLES.includes(user.role) && !['draft', 'registered', 'forwarded_locked', 'closed'].includes(childCase.status)
export const canEditSir = (user: User, childCase: ChildCase) =>
  SIR_ROLES.includes(user.role) && !['draft', 'registered', 'forwarded_locked', 'closed'].includes(childCase.status)

/** The medical examination after the rescue, on one line. */
export const medicalText = ({ profile }: ChildCase, locale: Locale) => [profile.medicalOn ? formatDate(profile.medicalOn, locale) : '', profile.medicalNote].filter(Boolean).join(' · ')

/** Extra rows for the child section of a case. */
export function profileRows(childCase: ChildCase, t: TFunction, locale: Locale): [string, string][] {
  const p = childCase.profile
  const none = t('common.none')
  const rows: [string, string][] = [
    [t('profile.dobAvailable'), p.dobAvailable ? t('common.yes') : t('profile.ageAssessedShort')],
    [t('profile.education'), t(`education.${p.education}`)],
    [t('profile.casteName'), p.casteName || none],
    [t('profile.father'), p.fatherName || none],
    [t('profile.mother'), p.motherName || none],
    [t('profile.addressTitle'), homeAddress(childCase, t)],
    [t('profile.interState'), isOutsideState(childCase) ? t('profile.outside', { state: p.homeState }) : t('profile.within')],
  ]
  if (p.medicalOn || p.medicalNote) rows.push([t('profile.medical'), medicalText(childCase, locale)])
  if (p.previousChildId) rows.push([t('profile.previous'), p.previousChildId])
  if (p.legacyId) rows.push([t('profile.legacyId'), p.legacyId])
  return rows
}

function YesNo({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  const { t } = useTranslation()
  return (
    <SelectInput value={value ? 'yes' : 'no'} onChange={(event) => onChange(event.target.value === 'yes')}>
      <option value="yes">{t('common.yes')}</option>
      <option value="no">{t('common.no')}</option>
    </SelectInput>
  )
}

function EditBar({ editing, canEdit, blocked, busy, saveLabel, onEdit, onSave, onCancel }: { editing: boolean; canEdit: boolean; blocked?: boolean; busy?: boolean; saveLabel?: string; onEdit: () => void; onSave: () => void; onCancel: () => void }) {
  const { t } = useTranslation()
  if (!canEdit) return null
  return editing ? (
    <div className="flex flex-wrap gap-3">
      <Button disabled={blocked || busy} onClick={onSave}>{saveLabel ?? t('common.save')}</Button>
      <Button variant="secondary" disabled={busy} onClick={onCancel}>
        {t('common.cancel')}
      </Button>
    </div>
  ) : (
    <Button variant="secondary" onClick={onEdit}>
      {t('records.edit')}
    </Button>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-3 rounded-2xl border border-slate-200 p-4">
      <h3 className="font-semibold text-brand-800">{title}</h3>
      {children}
    </div>
  )
}

// ------------------------------------------------------------------ labour department relief
export function ReliefPanel({ childCase, readOnly = false }: { childCase: ChildCase; readOnly?: boolean }) {
  const { t } = useTranslation()
  const { user, locale, saveRecord } = useStore()
  const { busy, run } = useBusySubmit()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<LrdRelief>(childCase.relief)
  if (!user) return null
  const canEdit = !readOnly && canEditRelief(user, childCase)
  const r = editing ? draft : childCase.relief
  const set = (patch: Partial<LrdRelief>) => setDraft((current) => ({ ...current, ...patch }))
  const setCmrf = (patch: Partial<LrdRelief['cmrf']>) => setDraft((current) => ({ ...current, cmrf: { ...current.cmrf, ...patch } }))
  const yes = (value: boolean) => (value ? t('common.yes') : t('common.no'))
  const date = (value: string) => (value ? formatDate(value, locale) : t('common.none'))

  return (
    <BusyForm busy={busy} className="grid gap-3">
      {!editing ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Group title={t('relief.packageTitle')}>
            <DetailGrid
              rows={[
                [t('relief.packageProvided'), yes(r.packageProvided)],
                [t('relief.packageDate'), date(r.packageDate)],
                [t('relief.amount'), r.packageAmount ? formatMoney(r.packageAmount, locale) : t('common.none')],
                [t('relief.mode'), r.packageMode ? t(`relief.modes.${r.packageMode}`) : t('common.none')],
              ]}
            />
          </Group>
          <Group title={t('relief.fundsTitle')}>
            <DetailGrid
              rows={[
                [t('relief.dcrwa'), yes(r.dcrwaDeposited) + (r.dcrwaReason && !r.dcrwaDeposited ? ` — ${r.dcrwaReason}` : '')],
                [t('compStatus.title'), `${t(`compStatus.${childCase.compensationStatus}`)}${childCase.compensation ? ` · ${formatMoney(childCase.compensation, locale)}` : ''}`],
                [t('relief.wagesClaimed'), formatMoney(r.wagesClaimed, locale)],
                [t('relief.wagesCollected'), formatMoney(r.wagesCollected, locale)],
              ]}
            />
          </Group>
          <Group title={t('relief.cmrfTitle')}>
            <DetailGrid
              rows={[
                [t('relief.verified'), r.cmrf.physicallyVerified ? `${t('common.yes')} (${date(r.cmrf.verifiedOn)})` : t('common.no')],
                [t('relief.eligible'), yes(r.cmrf.eligible)],
                ...(r.cmrf.eligible
                  ? ([
                      [t('relief.demandRaised'), yes(r.cmrf.demandRaised)],
                      [t('relief.demandReceived'), yes(r.cmrf.demandReceived)],
                      ...(BANK_ACCOUNT
                        ? [
                            [t('relief.bankAvailable'), r.cmrf.bankAvailable ? `${t('common.yes')}${r.cmrf.bankName ? ` (${r.cmrf.bankName})` : ''}` : t('common.no')],
                            [t('relief.account'), childCase.bankAccount ? `${childCase.bankAccount} · ${childCase.ifsc}` : t('common.none')],
                          ]
                        : []),
                      [t('relief.transferred'), r.cmrf.transferred ? `${t('common.yes')} (${date(r.cmrf.transferDate)})` : t('common.no')],
                      [t('relief.fd'), r.cmrf.fdNumber || t('common.none')],
                    ] as [string, string][])
                  : []),
              ]}
            />
            {!r.cmrf.eligible ? <p className="mt-2 text-sm">{t('track.cmrfClosed')}</p> : null}
          </Group>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Group title={t('relief.packageTitle')}>
            <Field label={t('relief.packageProvided')}>
              <YesNo value={draft.packageProvided} onChange={(value) => set({ packageProvided: value, packageDate: value ? draft.packageDate || todayISO() : draft.packageDate })} />
            </Field>
            {draft.packageProvided ? (
              <>
                <Field label={t('relief.packageDate')}>
                  <TextInput type="date" value={draft.packageDate} onChange={(event) => set({ packageDate: event.target.value })} />
                </Field>
                <Field label={t('relief.amount')}>
                  <SelectInput value={String(draft.packageAmount || RELIEF.packageHigh)} onChange={(event) => set({ packageAmount: Number(event.target.value) })}>
                    {[RELIEF.packageLow, RELIEF.packageHigh].map((amount) => (
                      <option key={amount} value={amount}>
                        {formatMoney(amount, locale)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label={t('relief.mode')}>
                  <SelectInput value={draft.packageMode || 'bank'} onChange={(event) => set({ packageMode: event.target.value as LrdRelief['packageMode'] })}>
                    <option value="bank">{t('relief.modes.bank')}</option>
                    <option value="cash">{t('relief.modes.cash')}</option>
                  </SelectInput>
                </Field>
              </>
            ) : null}
          </Group>
          <Group title={t('relief.fundsTitle')}>
            <Field label={t('relief.dcrwa')}>
              <YesNo value={draft.dcrwaDeposited} onChange={(value) => set({ dcrwaDeposited: value })} />
            </Field>
            {!draft.dcrwaDeposited ? (
              <Field label={t('relief.reason')}>
                <TextInput value={draft.dcrwaReason} onChange={(event) => set({ dcrwaReason: event.target.value })} />
              </Field>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('relief.wagesClaimed')}>
                <TextInput inputMode="numeric" value={String(draft.wagesClaimed || '')} onChange={(event) => set({ wagesClaimed: Number(event.target.value.replace(/\D/g, '')) })} />
              </Field>
              <Field label={t('relief.wagesCollected')}>
                <TextInput inputMode="numeric" value={String(draft.wagesCollected || '')} onChange={(event) => set({ wagesCollected: Number(event.target.value.replace(/\D/g, '')) })} />
              </Field>
            </div>
          </Group>
          <Group title={t('relief.cmrfTitle')}>
            <Field label={t('relief.verified')}>
              <YesNo value={draft.cmrf.physicallyVerified} onChange={(value) => setCmrf({ physicallyVerified: value, verifiedOn: value ? draft.cmrf.verifiedOn || todayISO() : '' })} />
            </Field>
            {draft.cmrf.physicallyVerified ? (
              <Field label={t('relief.verifiedOn')}>
                <TextInput type="date" value={draft.cmrf.verifiedOn} onChange={(event) => setCmrf({ verifiedOn: event.target.value })} />
              </Field>
            ) : null}
            <Field label={t('relief.eligible')}>
              <YesNo value={draft.cmrf.eligible} onChange={(value) => setCmrf({ eligible: value })} />
            </Field>
            {draft.cmrf.eligible ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t('relief.demandRaised')}>
                    <YesNo value={draft.cmrf.demandRaised} onChange={(value) => setCmrf({ demandRaised: value })} />
                  </Field>
                  <Field label={t('relief.demandReceived')}>
                    <YesNo value={draft.cmrf.demandReceived} onChange={(value) => setCmrf({ demandReceived: value })} />
                  </Field>
                  {BANK_ACCOUNT ? (
                    <Field label={t('relief.bankAvailable')}>
                      <YesNo value={draft.cmrf.bankAvailable} onChange={(value) => setCmrf({ bankAvailable: value })} />
                    </Field>
                  ) : null}
                </div>
                {BANK_ACCOUNT && draft.cmrf.bankAvailable ? (
                  <Field label={t('relief.bankName')} hint={t('relief.accountHint', { account: childCase.bankAccount || t('common.none') })}>
                    <TextInput value={draft.cmrf.bankName} onChange={(event) => setCmrf({ bankName: event.target.value })} />
                  </Field>
                ) : null}
                <Field label={t('relief.transferred')}>
                  <YesNo value={draft.cmrf.transferred} onChange={(value) => setCmrf({ transferred: value, transferDate: value ? draft.cmrf.transferDate || todayISO() : '' })} />
                </Field>
                {draft.cmrf.transferred ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={t('relief.transferDate')}>
                      <TextInput type="date" value={draft.cmrf.transferDate} onChange={(event) => setCmrf({ transferDate: event.target.value })} />
                    </Field>
                    <Field label={t('relief.fd')}>
                      <TextInput value={draft.cmrf.fdNumber} onChange={(event) => setCmrf({ fdNumber: event.target.value })} />
                    </Field>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-sm">{t('track.cmrfClosed')}</p>
            )}
          </Group>
        </div>
      )}
      <div>
        <EditBar
          editing={editing}
          canEdit={canEdit}
          onEdit={() => {
            setDraft(childCase.relief)
            setEditing(true)
          }}
          onCancel={() => setEditing(false)}
          busy={busy}
          onSave={() => {
            const next = { ...draft, packageAmount: draft.packageProvided ? draft.packageAmount || RELIEF.packageHigh : 0, packageMode: draft.packageProvided ? draft.packageMode || 'bank' : '' } as LrdRelief
            void run(() => {
              if (saveRecord(childCase.id, 'relief', next)) setEditing(false)
            })
          }}
        />
      </div>
    </BusyForm>
  )
}

// ------------------------------------------------------------------ production and preliminary order
export function ProductionPanel({ childCase, readOnly = false, onEditing }: { childCase: ChildCase; readOnly?: boolean; onEditing?: (on: boolean) => void }) {
  const { t } = useTranslation()
  const { user, locale, saveRecord, notify } = useStore()
  const { busy, run } = useBusySubmit()
  // Nothing recorded yet: the form opens ready to fill.
  const [editing, setOpen] = useState(() => Boolean(user) && !readOnly && !childCase.producedOn && canEditProduction(user!, childCase))
  const setEditing = (on: boolean) => {
    setOpen(on)
    onEditing?.(on)
  }
  const [draft, setDraft] = useState<ProductionOrder>(childCase.production)
  const [producedOn, setProducedOn] = useState(childCase.producedOn || todayISO())
  if (!user) return null
  const canEdit = !readOnly && canEditProduction(user, childCase)
  const p = childCase.production
  const set = (patch: Partial<ProductionOrder>) => setDraft((current) => ({ ...current, ...patch }))

  return (
    <BusyForm busy={busy} className="grid gap-3">
      {!editing ? (
        <DetailGrid
          rows={[
            [t('case.produced'), childCase.producedOn ? formatDate(childCase.producedOn, locale) : t('common.none')],
            [t('production.producedBy'), p.producedBy ? t(`production.by.${p.producedBy}`) : t('common.none')],
            [t('production.interim'), p.interimOrder ? t(`production.orders.${p.interimOrder}`) : t('common.none')],
            ...(p.institutionId ? ([[t('cwc.institution'), institutionLabel(p.institutionId, locale)]] as [string, string][]) : []),
            [t('production.trackChild'), p.trackChild ? t('common.yes') : t('common.no')],
            [t('production.orderFile'), p.orderFileName || t('files.none')],
            [t('production.remarks'), p.remarks || t('common.none')],
          ]}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`${t('case.produced')} *`} hint={t('case.afterHelp')}>
            <TextInput type="date" value={producedOn} onChange={(event) => setProducedOn(event.target.value)} />
          </Field>
          <Field label={t('production.producedBy')}>
            <SelectInput value={draft.producedBy} onChange={(event) => set({ producedBy: event.target.value as ProducedBy })}>
              <option value="">{t('common.select')}</option>
              {PRODUCED_BY.map((item) => (
                <option key={item} value={item}>
                  {t(`production.by.${item}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t('production.interim')}>
            <SelectInput value={draft.interimOrder} onChange={(event) => set({ interimOrder: event.target.value as InterimOrder })}>
              <option value="">{t('common.select')}</option>
              {INTERIM_ORDERS.map((item) => (
                <option key={item} value={item}>
                  {t(`production.orders.${item}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t('production.trackChild')}>
            <YesNo value={draft.trackChild} onChange={(value) => set({ trackChild: value })} />
          </Field>
          <FileField label={t('production.orderFile')} hint={t('files.none')} action={t('files.choose')} value={draft.orderFileName} onPick={(fileName) => set({ orderFileName: fileName })} />
          <div className="sm:col-span-2">
            <Field label={t('production.remarks')} hint={t('production.remarksHint')}>
              <TextArea rows={2} maxLength={1000} value={draft.remarks} onChange={(event) => set({ remarks: event.target.value })} />
            </Field>
          </div>
        </div>
      )}
      <div>
        <EditBar
          blocked={!producedOn}
          editing={editing}
          saveLabel={t('production.save')}
          canEdit={canEdit}
          onEdit={() => {
            setDraft(childCase.production)
            setProducedOn(childCase.producedOn || todayISO())
            setEditing(true)
          }}
          onCancel={() => setEditing(false)}
          busy={busy}
          onSave={() => {
            const dateProblem = laterDateProblem(producedOn, childCase.rescueDate, 'produced')
            if (dateProblem) {
              notify(dateProblem, 'danger')
              return
            }
            void run(() => {
              if (saveRecord(childCase.id, 'production', { ...draft, remarks: draft.remarks.trim() }, producedOn)) setEditing(false)
            })
          }}
        />
      </div>
    </BusyForm>
  )
}

// ------------------------------------------------------------------ social investigation report
const TEXT_PARTS = SIR_PARTS.filter((key): key is Exclude<SirPart, 'education'> => key !== 'education')

export function SirPanel({ childCase, readOnly = false, onEditing }: { childCase: ChildCase; readOnly?: boolean; onEditing?: (on: boolean) => void }) {
  const { t } = useTranslation()
  const { user, locale, saveRecord } = useStore()
  const { busy, run } = useBusySubmit()
  // The report is still to be written: the form opens ready to fill.
  const [editing, setOpen] = useState(() => Boolean(user) && !readOnly && !childCase.sir.updatedOn && !childCase.sir.fileName && canEditSir(user!, childCase))
  const setEditing = (on: boolean) => {
    setOpen(on)
    onEditing?.(on)
  }
  const [draft, setDraft] = useState<SirRecord>(childCase.sir)
  if (!user) return null
  const canEdit = !readOnly && canEditSir(user, childCase)
  const s = editing ? draft : childCase.sir
  const set = (patch: Partial<SirRecord>) => setDraft((current) => ({ ...current, ...patch }))

  return (
    <BusyForm busy={busy} className="grid gap-3">
      <p className="text-sm text-slate-600">
        {t('sir.progress', sirProgress(s))}
        {childCase.sir.updatedOn ? ` · ${t('sir.updated', { date: formatDate(childCase.sir.updatedOn, locale) })}` : ''}
      </p>
      {editing ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('sir.officer')}>
            <SelectInput value={draft.officer} onChange={(event) => set({ officer: event.target.value as SirOfficer })}>
              <option value="">{t('common.select')}</option>
              {SIR_OFFICERS.map((item) => (
                <option key={item} value={item}>{t(`sir.officers.${item}`)}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t('sir.school')}>
            <SelectInput value={draft.schoolStatus} onChange={(event) => set({ schoolStatus: event.target.value as SchoolStatus })}>
              <option value="">{t('common.select')}</option>
              {SCHOOL_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {t(`sir.schoolStatus.${item}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t('sir.vocational')}>
            <YesNo value={draft.vocationalTraining} onChange={(value) => set({ vocationalTraining: value })} />
          </Field>
          {draft.vocationalTraining ? (
            <Field label={t('sir.vocationalType')}>
              <TextInput value={draft.vocationalType} onChange={(event) => set({ vocationalType: event.target.value })} />
            </Field>
          ) : null}
          {TEXT_PARTS.map((key) => (
            <Field key={key} label={t(`sir.parts.${key}`)} hint={t(`sir.hints.${key}`)}>
              <TextArea value={draft[key]} onChange={(event) => set({ [key]: event.target.value } as Partial<SirRecord>)} />
            </Field>
          ))}
          <FileField label={t('sir.file')} hint={t('files.hint')} action={t('files.choose')} value={draft.fileName} onPick={(fileName) => set({ fileName })} />
        </div>
      ) : (
        <DetailGrid
          rows={[
            [t('sir.officer'), s.officer ? t(`sir.officers.${s.officer}`) : t('common.none')],
            [t('sir.school'), s.schoolStatus ? t(`sir.schoolStatus.${s.schoolStatus}`) : t('common.none')],
            [t('sir.vocational'), s.vocationalTraining ? `${t('common.yes')}${s.vocationalType ? ` — ${s.vocationalType}` : ''}` : t('common.no')],
            ...TEXT_PARTS.map((key): [string, string] => [t(`sir.parts.${key}`), s[key] || t('sir.empty')]),
            [t('sir.file'), s.fileName || t('files.none')],
          ]}
        />
      )}
      <div>
        <EditBar
          editing={editing}
          canEdit={canEdit}
          onEdit={() => {
            setDraft(childCase.sir)
            setEditing(true)
          }}
          onCancel={() => setEditing(false)}
          busy={busy}
          onSave={() => {
            void run(() => {
              if (saveRecord(childCase.id, 'sir', { ...draft, updatedOn: todayISO() })) setEditing(false)
            })
          }}
        />
      </div>
    </BusyForm>
  )
}
