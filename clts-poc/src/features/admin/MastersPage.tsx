// Master data: add, view, edit and delete districts, blocks, police stations, committees, institutions, acts and schemes.
// Deleting is refused while a case, user or other master still points at the row.

import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Briefcase, Building2, Eye, Gavel, HandCoins, House, MapPinned, Pencil, Plus, RotateCcw, Scale, Shield, Trash2, type LucideIcon } from 'lucide-react'
import { DataTable, type Column } from '../../components/DataTable.tsx'
import { DetailList, Modal } from '../../components/Modal.tsx'
import { Field, Notice, ScreenBar, SelectInput, TextInput } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { departmentLabel } from '../../data/masters.ts'
import {
  FIXED_TABLES,
  MASTER_TABLES,
  deleteMasterRow,
  isDefaultRow,
  isEdited,
  masterRows,
  newMasterId,
  restoreMasterTable,
  saveMasterRow,
  useMasterVersion,
  type MasterTable,
} from '../../data/masterStore.ts'
import { pickText } from '../../lib/format.ts'
import { useStore } from '../../store/Store.tsx'
import { livesIn } from '../../store/workflow.ts'
import type { Act, Block, Committee, Department, District, Institution, InstitutionKind, Scheme, SchemeDept, Station } from '../../store/types.ts'

const ICON: Record<MasterTable, LucideIcon> = { districts: MapPinned, blocks: Building2, stations: Shield, committees: Scale, institutions: House, departments: Briefcase, acts: Gavel, schemes: HandCoins }
const DEPTS: SchemeDept[] = ['education', 'health', 'social_welfare', 'labour']

const KINDS: InstitutionKind[] = ['childrens_home', 'open_shelter', 'adoption_agency', 'other']
/** Lists whose rows belong to a district. */
const BY_DISTRICT: MasterTable[] = ['blocks', 'stations', 'committees', 'institutions']

type AnyRow = District | Block | Station | Committee | Institution | Department | Act | Scheme
type Draft = Record<string, string>

/** Editable fields per table: key, label key, kind. */
function fieldsFor(table: MasterTable): Array<{ key: string; label: string; kind?: 'number' | 'district' | 'dept' | 'area' | 'home' | 'phone'; required?: boolean }> {
  switch (table) {
    case 'districts':
      return [
        { key: 'name', label: 'masters.nameEn', required: true },
        { key: 'nameHi', label: 'masters.nameHi', required: true },
        { key: 'division', label: 'admin.division', required: true },
        { key: 'divisionHi', label: 'masters.divisionHi' },
      ]
    case 'blocks':
    case 'stations':
      return [
        { key: 'districtId', label: 'case.district', kind: 'district', required: true },
        { key: 'name', label: 'masters.nameEn', required: true },
        { key: 'nameHi', label: 'masters.nameHi', required: true },
      ]
    case 'committees':
      return [
        { key: 'districtId', label: 'case.district', kind: 'district', required: true },
        { key: 'name', label: 'masters.nameEn', required: true },
        { key: 'nameHi', label: 'masters.nameHi', required: true },
        { key: 'phone', label: 'profile.phone', kind: 'phone' },
        { key: 'address', label: 'masters.address' },
      ]
    case 'institutions':
      return [
        { key: 'districtId', label: 'case.district', kind: 'district', required: true },
        { key: 'name', label: 'masters.nameEn', required: true },
        { key: 'nameHi', label: 'masters.nameHi', required: true },
        { key: 'kind', label: 'masters.kind', kind: 'home', required: true },
        { key: 'capacity', label: 'masters.capacity', kind: 'number', required: true },
        { key: 'phone', label: 'profile.phone', kind: 'phone' },
      ]
    case 'departments':
      return [
        { key: 'name', label: 'masters.nameEn', required: true },
        { key: 'nameHi', label: 'masters.nameHi', required: true },
        { key: 'phone', label: 'profile.phone', kind: 'phone' },
      ]
    case 'acts':
      return [
        { key: 'name', label: 'masters.nameEn', required: true },
        { key: 'nameHi', label: 'masters.nameHi', required: true },
      ]
    case 'schemes':
      return [
        { key: 'name', label: 'masters.nameEn', required: true },
        { key: 'nameHi', label: 'masters.nameHi', required: true },
        { key: 'department', label: 'masters.department', kind: 'dept', required: true },
        { key: 'reason', label: 'masters.reason', kind: 'area' },
        { key: 'reasonHi', label: 'masters.reasonHi', kind: 'area' },
      ]
  }
}

function blankDraft(table: MasterTable): Draft {
  const draft: Draft = {}
  for (const field of fieldsFor(table)) draft[field.key] = field.kind === 'number' ? '0' : field.kind === 'dept' ? 'education' : field.kind === 'home' ? 'childrens_home' : ''
  if (BY_DISTRICT.includes(table)) draft.districtId = masterRows('districts')[0]?.id ?? ''
  return draft
}

export function MastersPage() {
  const { t } = useTranslation()
  const { user, users, cases, locale, logMaster, notify } = useStore()
  const { busy, run } = useBusySubmit()
  useMasterVersion()
  const [table, setTable] = useState<MasterTable>('districts')
  const [viewing, setViewing] = useState<AnyRow | null>(null)
  const [editing, setEditing] = useState<{ row: AnyRow | null; draft: Draft } | null>(null)
  const [removing, setRemoving] = useState<AnyRow | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [problem, setProblem] = useState('')

  const districtName = (id: string) => {
    const district = masterRows('districts').find((item) => item.id === id)
    return district ? pickText(locale, district.name, district.nameHi) : id
  }

  /** Who still points at a row; a row in use cannot be deleted. */
  const usage = (kind: MasterTable, id: string): Array<[string, number]> => {
    const found: Array<[string, number]> = []
    const add = (label: string, count: number) => count > 0 && found.push([label, count])
    if (kind === 'districts') {
      add(t('masters.useCases'), cases.filter((item) => item.districtId === id).length)
      add(t('masters.useUsers'), users.filter((item) => item.districtId === id).length)
      add(t('admin.blocks'), masterRows('blocks').filter((item) => item.districtId === id).length)
      add(t('admin.stations'), masterRows('stations').filter((item) => item.districtId === id).length)
      add(t('admin.committees'), masterRows('committees').filter((item) => item.districtId === id).length)
      add(t('admin.institutions'), masterRows('institutions').filter((item) => item.districtId === id).length)
    }
    if (kind === 'blocks') add(t('masters.useCases'), cases.filter((item) => item.blockId === id).length)
    if (kind === 'stations') add(t('masters.useCases'), cases.filter((item) => item.stationId === id).length)
    if (kind === 'committees') {
      const districtId = masterRows('committees').find((item) => item.id === id)?.districtId
      add(t('masters.useCases'), cases.filter((item) => item.referral.districtId === districtId || item.districtId === districtId).length)
      add(t('masters.useUsers'), users.filter((item) => item.role === 'cwc' && item.districtId === districtId).length)
    }
    if (kind === 'institutions') {
      add(t('masters.useCases'), cases.filter((item) => item.cwc?.institutionId === id).length)
      add(t('masters.useUsers'), users.filter((item) => item.institutionId === id).length)
    }
    if (kind === 'departments') add(t('admin.schemes'), masterRows('schemes').filter((item) => item.department === id).length)
    if (kind === 'acts') add(t('masters.useCases'), cases.filter((item) => item.acts.includes(id)).length)
    if (kind === 'schemes') add(t('masters.useCases'), cases.filter((item) => item.rehab.some((entry) => entry.schemeId === id)).length)
    return found
  }

  const rows = masterRows(table) as AnyRow[]
  const counts = Object.fromEntries(MASTER_TABLES.map((key) => [key, masterRows(key).length])) as Record<MasterTable, number>
  const label = (row: AnyRow) => pickText(locale, row.name, row.nameHi)
  const living = (id: string) => cases.filter((item) => item.status !== 'closed' && livesIn(item) === id).length
  const fixed = FIXED_TABLES.includes(table)
  const usedCount = (row: AnyRow) => usage(table, row.id).reduce((sum, [, n]) => sum + n, 0)

  const columns = useMemo(() => {
    const base: Column<AnyRow>[] = [
      {
        key: 'name',
        header: t('masters.name'),
        sort: (row) => label(row),
        search: (row) => `${row.name} ${row.nameHi} ${row.id}`,
        cell: (row) => (
          <span className="block min-w-[10rem]">
            <span className="block font-semibold text-ink">{row.name}</span>
            <span className="block text-xs text-slate-500">{row.nameHi}</span>
          </span>
        ),
      },
      { key: 'id', header: t('masters.code'), sort: (row) => row.id, cell: (row) => <span className="font-mono text-xs text-slate-600">{row.id}</span>, hideBelow: 'md' },
    ]
    if (table === 'districts') {
      base.push({ key: 'division', header: t('admin.division'), sort: (row) => (row as District).division, search: (row) => `${(row as District).division} ${(row as District).divisionHi}`, cell: (row) => pickText(locale, (row as District).division, (row as District).divisionHi) })
    }
    if (BY_DISTRICT.includes(table)) {
      base.push({ key: 'district', header: t('case.district'), sort: (row) => districtName((row as Block).districtId), search: (row) => districtName((row as Block).districtId), cell: (row) => districtName((row as Block).districtId) })
    }
    if (table === 'institutions') {
      base.push(
        { key: 'kind', header: t('masters.kind'), sort: (row) => (row as Institution).kind, cell: (row) => t(`institutionKind.${(row as Institution).kind}`), hideBelow: 'md' },
        {
          key: 'places',
          header: t('masters.placesUsed'),
          sort: (row) => living(row.id),
          cell: (row) => <span className={`tabular-nums ${living(row.id) > (row as Institution).capacity ? 'font-bold text-red-800' : ''}`}>{living(row.id)} / {(row as Institution).capacity}</span>,
        },
      )
    }
    if (table === 'schemes') {
      base.push({ key: 'dept', header: t('masters.department'), sort: (row) => (row as Scheme).department, cell: (row) => departmentLabel((row as Scheme).department, locale) })
    }
    base.push(
      {
        key: 'used',
        header: t('masters.inUse'),
        sort: (row) => usedCount(row),
        cell: (row) => {
          const n = usedCount(row)
          return n ? <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800">{t('masters.links', { count: n })}</span> : <span className="text-xs text-slate-400">{t('masters.unused')}</span>
        },
        hideBelow: 'sm',
      },
      {
        key: 'origin',
        header: t('masters.origin'),
        sort: (row) => (isDefaultRow(table, row.id) ? 0 : 1),
        cell: (row) =>
          isDefaultRow(table, row.id) ? (
            <span className="text-xs text-slate-500">{t('masters.shipped')}</span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">{t('masters.added')}</span>
          ),
        hideBelow: 'lg',
      },
      {
        key: 'actions',
        header: t('masters.actions'),
        className: 'text-right',
        cell: (row) => (
          <span className="flex justify-end gap-1">
            <IconButton label={t('masters.view')} onClick={() => setViewing(row)}>
              <Eye size={16} aria-hidden />
            </IconButton>
            <IconButton label={t('masters.edit')} onClick={() => openEdit(row)}>
              <Pencil size={16} aria-hidden />
            </IconButton>
            {fixed ? null : (
              <IconButton label={t('masters.delete')} tone="danger" onClick={() => setRemoving(row)}>
                <Trash2 size={16} aria-hidden />
              </IconButton>
            )}
          </span>
        ),
      },
    )
    return base
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, locale, t, cases, users, counts.districts, counts.blocks, counts.stations])

  if (!user) return null

  function openEdit(row: AnyRow | null) {
    setProblem('')
    if (!row) return setEditing({ row: null, draft: blankDraft(table) })
    const draft: Draft = {}
    for (const field of fieldsFor(table)) draft[field.key] = String((row as unknown as Record<string, unknown>)[field.key] ?? '')
    setEditing({ row, draft })
  }

  function save() {
    if (!editing) return
    const { row, draft } = editing
    const missing = fieldsFor(table).filter((field) => field.required && !draft[field.key]?.trim())
    if (missing.length) {
      const text = t('masters.fill', { fields: missing.map((field) => t(field.label)).join(', ') })
      setProblem(text)
      notify('masters.fill', 'danger', text)
      return
    }
    const clean: Record<string, unknown> = { ...(row ?? {}) }
    for (const field of fieldsFor(table)) clean[field.key] = field.kind === 'number' ? Number(draft[field.key] || 0) : draft[field.key].trim()
    if (table === 'districts') {
      clean.divisionHi = clean.divisionHi || clean.division
      if (!row) Object.assign(clean, { x: 50, y: 50, sampleRescues: 0, sampleRehabRate: 0, samplePendingCwc: 0 })
    }
    if (table === 'schemes' && !row) Object.assign(clean, { rule: {}, reason: clean.reason || '', reasonHi: clean.reasonHi || clean.reason || '' })
    if (table === 'committees' && masterRows('committees').some((item) => item.id !== row?.id && item.districtId === clean.districtId)) {
      const text = t('masters.oneCommittee')
      setProblem(text)
      notify('masters.oneCommittee', 'danger', text)
      return
    }
    if (draft.phone?.trim() && !/^\d{5,12}$/.test(draft.phone.trim())) {
      const text = t('masters.badPhone')
      setProblem(text)
      notify('masters.badPhone', 'danger', text)
      return
    }
    const duplicate = rows.find((item) => item.id !== row?.id && item.name.trim().toLowerCase() === String(clean.name).toLowerCase() && (!('districtId' in item) || (item as Block).districtId === clean.districtId))
    if (duplicate) {
      const text = t('masters.duplicate', { name: duplicate.name })
      setProblem(text)
      notify('masters.duplicate', 'danger', text)
      return
    }
    if (!row) {
      const short = { blocks: 'blk', stations: 'ps', committees: 'cwc', institutions: 'cci' }[table as string]
      const prefix = short ? `${short}-${clean.districtId}` : ''
      clean.id = newMasterId(table, String(clean.name), prefix)
    }
    void run(() => {
      saveMasterRow(table, clean as never, row?.id)
      logMaster(row ? 'edit' : 'add', t(`admin.${table}`), String(clean.name))
      setEditing(null)
      notify(row ? 'masters.savedEdit' : 'masters.savedAdd', 'ok', t(row ? 'masters.savedEdit' : 'masters.savedAdd', { name: clean.name }))
    })
  }

  function remove() {
    if (!removing) return
    void run(() => {
      deleteMasterRow(table, removing.id)
      logMaster('delete', t(`admin.${table}`), removing.name)
      notify('masters.deleted', 'ok', t('masters.deleted', { name: removing.name }))
      setRemoving(null)
    })
  }

  const Icon = ICON[table]
  const usedBy = removing ? usage(table, removing.id) : []
  const btn = 'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold'

  return (
    <div className="grid gap-3">
      <ScreenBar title={t('admin.mastersTitle')} note={t('masters.lede')} />

      <div role="tablist" aria-label={t('admin.mastersTitle')} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MASTER_TABLES.map((key) => {
          const TabIcon = ICON[key]
          const active = table === key
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTable(key)}
              className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-left shadow-sm transition ${active ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-200 bg-white hover:border-brand-600'}`}
            >
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${active ? 'bg-white/15' : 'bg-brand-50 text-brand-700'}`}>
                <TabIcon size={18} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className={`block truncate text-xs font-semibold ${active ? 'text-white/80' : 'text-slate-500'}`}>{t(`admin.${key}`)}</span>
                <span className="block text-lg font-bold tabular-nums leading-tight">{counts[key]}</span>
              </span>
              {isEdited(key) ? <span className={`ml-auto h-2 w-2 shrink-0 rounded-full ${active ? 'bg-amber-300' : 'bg-amber-500'}`} title={t('masters.changed')} /> : null}
            </button>
          )
        })}
      </div>

      <DataTable<AnyRow>
        key={table}
        title={t(`admin.${table}`)}
        rows={rows}
        rowKey={(row) => row.id}
        columns={columns}
        searchPlaceholder={t('masters.searchIn', { table: t(`admin.${table}`).toLowerCase() })}
        filters={
          BY_DISTRICT.includes(table)
            ? [
                {
                  key: 'district',
                  label: t('case.district'),
                  options: masterRows('districts').map((item) => ({ value: item.id, label: pickText(locale, item.name, item.nameHi) })),
                  test: (row, value) => (row as Block).districtId === value,
                },
              ]
            : table === 'districts'
              ? [
                  {
                    key: 'division',
                    label: t('admin.division'),
                    options: [...new Set(masterRows('districts').map((item) => item.division))].map((value) => ({ value, label: value })),
                    test: (row, value) => (row as District).division === value,
                  },
                ]
              : table === 'schemes'
                ? [{ key: 'dept', label: t('masters.department'), options: DEPTS.map((value) => ({ value, label: departmentLabel(value, locale) })), test: (row, value) => (row as Scheme).department === value }]
                : []
        }
        toolbar={
          <>
            {isEdited(table) ? (
              <button type="button" className={`${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`} onClick={() => setRestoring(true)}>
                <RotateCcw size={15} aria-hidden /> {t('masters.restore')}
              </button>
            ) : null}
            {fixed ? null : (
              <button type="button" className={`${btn} bg-brand-700 text-white hover:bg-brand-800`} onClick={() => openEdit(null)}>
                <Plus size={16} aria-hidden /> {t('masters.add', { table: t(`masters.one.${table}`) })}
              </button>
            )}
          </>
        }
        minWidth="46rem"
      />

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        icon={<Icon size={18} aria-hidden />}
        title={viewing ? label(viewing) : ''}
        subtitle={viewing ? `${t(`masters.one.${table}`)} · ${viewing.id}` : ''}
        footer={
          viewing ? (
            <>
              <button type="button" className={`${btn} border border-slate-300 bg-white text-slate-700`} onClick={() => setViewing(null)}>
                {t('common.close')}
              </button>
              <button
                type="button"
                className={`${btn} bg-brand-700 text-white`}
                onClick={() => {
                  const row = viewing
                  setViewing(null)
                  openEdit(row)
                }}
              >
                <Pencil size={15} aria-hidden /> {t('masters.edit')}
              </button>
            </>
          ) : null
        }
      >
        {viewing ? (
          <div className="grid gap-3">
            <DetailList
              items={[
                [t('masters.code'), <span className="font-mono">{viewing.id}</span>],
                ...fieldsFor(table).map((field): [string, ReactNode] => {
                  const value = String((viewing as unknown as Record<string, unknown>)[field.key] ?? '')
                  return [t(field.label), field.kind === 'district' ? districtName(value) : field.kind === 'dept' ? departmentLabel(value as SchemeDept, locale) : field.kind === 'home' ? t(`institutionKind.${value}`) : value || t('common.notRecorded')]
                }),
                [t('masters.origin'), isDefaultRow(table, viewing.id) ? t('masters.shipped') : t('masters.added')],
              ]}
            />
            <div>
              <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">{t('masters.inUse')}</h3>
              {usage(table, viewing.id).length ? (
                <ul className="flex flex-wrap gap-2">
                  {usage(table, viewing.id).map(([what, n]) => (
                    <li key={what} className="rounded-full bg-sky-50 px-3 py-1 text-sm font-semibold text-sky-800">
                      {what}: {n}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">{t('masters.unusedLong')}</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        icon={editing?.row ? <Pencil size={18} aria-hidden /> : <Plus size={18} aria-hidden />}
        title={editing?.row ? t('masters.editTitle', { name: editing.row.name }) : t('masters.add', { table: t(`masters.one.${table}`) })}
        subtitle={t(`admin.${table}`)}
        footer={
          <>
            <button type="button" className={`${btn} border border-slate-300 bg-white text-slate-700`} onClick={() => setEditing(null)}>
              {t('common.cancel')}
            </button>
            <button type="button" className={`${btn} bg-brand-700 text-white hover:bg-brand-800`} disabled={busy} onClick={save}>
              {t('common.save')}
            </button>
          </>
        }
      >
        {editing ? (
          <BusyForm busy={busy}>
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              save()
            }}
          >
            {problem ? (
              <div className="sm:col-span-2">
                <Notice tone="danger">{problem}</Notice>
              </div>
            ) : null}
            {fieldsFor(table).map((field) => {
              const value = editing.draft[field.key] ?? ''
              const set = (next: string) => setEditing({ ...editing, draft: { ...editing.draft, [field.key]: next } })
              const text = `${t(field.label)}${field.required ? ' *' : ''}`
              if (field.kind === 'district')
                return (
                  <div key={field.key} className="sm:col-span-2">
                    <Field label={text}>
                      <SelectInput value={value} onChange={(event) => set(event.target.value)}>
                        {masterRows('districts').map((item) => (
                          <option key={item.id} value={item.id}>
                            {pickText(locale, item.name, item.nameHi)}
                          </option>
                        ))}
                      </SelectInput>
                    </Field>
                  </div>
                )
              if (field.kind === 'dept')
                return (
                  <Field key={field.key} label={text}>
                    <SelectInput value={value} onChange={(event) => set(event.target.value)}>
                      {DEPTS.map((item) => (
                        <option key={item} value={item}>
                          {departmentLabel(item, locale)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                )
              if (field.kind === 'home')
                return (
                  <Field key={field.key} label={text}>
                    <SelectInput value={value} onChange={(event) => set(event.target.value)}>
                      {KINDS.map((item) => (
                        <option key={item} value={item}>
                          {t(`institutionKind.${item}`)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                )
              if (field.kind === 'area')
                return (
                  <div key={field.key} className="sm:col-span-2">
                    <Field label={text}>
                      <textarea value={value} rows={2} onChange={(event) => set(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                    </Field>
                  </div>
                )
              return (
                <Field key={field.key} label={text}>
                  <TextInput type={field.kind === 'number' ? 'number' : 'text'} min={0} value={value} onChange={(event) => set(event.target.value)} />
                </Field>
              )
            })}
            {editing.row ? <p className="text-xs text-slate-500 sm:col-span-2">{t('masters.codeKept', { id: editing.row.id })}</p> : null}
            <button type="submit" className="sr-only">
              {t('common.save')}
            </button>
          </form>
          </BusyForm>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        size="sm"
        icon={<Trash2 size={18} aria-hidden className="text-red-700" />}
        title={removing ? t('masters.deleteTitle', { name: removing.name }) : ''}
        subtitle={t(`admin.${table}`)}
        footer={
          <>
            <button type="button" className={`${btn} border border-slate-300 bg-white text-slate-700`} onClick={() => setRemoving(null)}>
              {t('common.cancel')}
            </button>
            <button type="button" disabled={usedBy.length > 0} className={`${btn} bg-red-700 text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-40`} onClick={remove}>
              <Trash2 size={15} aria-hidden /> {t('masters.delete')}
            </button>
          </>
        }
      >
        {usedBy.length ? (
          <div className="grid gap-2 text-sm">
            <Notice tone="warn">{t('masters.blocked')}</Notice>
            <ul className="grid gap-1">
              {usedBy.map(([what, n]) => (
                <li key={what} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5">
                  <span>{what}</span>
                  <span className="font-bold tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-slate-700">{t('masters.deleteBody')}</p>
        )}
      </Modal>

      <Modal
        open={restoring}
        onClose={() => setRestoring(false)}
        size="sm"
        icon={<RotateCcw size={18} aria-hidden />}
        title={t('masters.restoreTitle', { table: t(`admin.${table}`) })}
        footer={
          <>
            <button type="button" className={`${btn} border border-slate-300 bg-white text-slate-700`} onClick={() => setRestoring(false)}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className={`${btn} bg-brand-700 text-white`}
              onClick={() => {
                void run(() => {
                  restoreMasterTable(table)
                  logMaster('restore', t(`admin.${table}`), '')
                  setRestoring(false)
                  notify('masters.restored', 'ok', t('masters.restored', { table: t(`admin.${table}`) }))
                })
              }}
            >
              {t('masters.restore')}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-700">{t('masters.restoreBody')}</p>
      </Modal>
    </div>
  )
}

function IconButton({ label, tone, onClick, children }: { label: string; tone?: 'danger'; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${tone === 'danger' ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-slate-200 text-slate-600 hover:border-brand-600 hover:text-brand-800'}`}
    >
      {children}
    </button>
  )
}
