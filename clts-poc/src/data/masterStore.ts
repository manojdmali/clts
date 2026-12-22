// Editable master data. The shipped JSON stays the default; the administrator's additions,
// edits and deletions are kept in this browser and applied in place to the shared master
// arrays, so every screen (forms, filters, reports) sees the change.

import { useSyncExternalStore } from 'react'
import type { Act, Block, Committee, Department, District, Institution, Scheme, Station } from '../store/types.ts'
import { schemes } from '../lib/schemes.ts'
import { acts, blocks, committees, departments, districts, institutions, stations } from './masters.ts'

export type MasterTable = 'districts' | 'blocks' | 'stations' | 'committees' | 'institutions' | 'departments' | 'acts' | 'schemes'
export const MASTER_TABLES: MasterTable[] = ['districts', 'blocks', 'stations', 'committees', 'institutions', 'departments', 'acts', 'schemes']
/** Each department is tied to an officer's role, so its details can be edited but none can be added or removed. */
export const FIXED_TABLES: MasterTable[] = ['departments']

interface RowMap {
  districts: District
  blocks: Block
  stations: Station
  committees: Committee
  institutions: Institution
  departments: Department
  acts: Act
  schemes: Scheme
}
export type MasterRow<T extends MasterTable> = RowMap[T]

const KEY = 'clts-masters-v1'
const live: { [T in MasterTable]: RowMap[T][] } = { districts, blocks, stations, committees, institutions, departments, acts, schemes }
const defaults: { [T in MasterTable]: RowMap[T][] } = {
  districts: districts.map((row) => ({ ...row })),
  blocks: blocks.map((row) => ({ ...row })),
  stations: stations.map((row) => ({ ...row })),
  committees: committees.map((row) => ({ ...row })),
  institutions: institutions.map((row) => ({ ...row })),
  departments: departments.map((row) => ({ ...row })),
  acts: acts.map((row) => ({ ...row })),
  schemes: schemes.map((row) => ({ ...row })),
}

type Saved = Partial<{ [T in MasterTable]: RowMap[T][] }>
let version = 0
const listeners = new Set<() => void>()

function read(): Saved {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Saved
  } catch {
    return {}
  }
}

function replace<T extends MasterTable>(table: T, rows: RowMap[T][]) {
  const target = live[table] as RowMap[T][]
  target.splice(0, target.length, ...rows)
}

// Apply saved edits once, when the app loads.
const saved = read()
for (const table of MASTER_TABLES) {
  const rows = saved[table]
  if (Array.isArray(rows)) replace(table, rows as never)
}

function persist(table: MasterTable) {
  const next = read()
  ;(next as Record<string, unknown>)[table] = live[table]
  localStorage.setItem(KEY, JSON.stringify(next))
  version += 1
  listeners.forEach((listener) => listener())
}

export function masterRows<T extends MasterTable>(table: T): RowMap[T][] {
  return live[table] as RowMap[T][]
}

export function isEdited(table: MasterTable) {
  return Array.isArray(read()[table])
}

export function saveMasterRow<T extends MasterTable>(table: T, row: RowMap[T], previousId?: string) {
  const rows = live[table] as RowMap[T][]
  const index = rows.findIndex((item) => item.id === (previousId ?? row.id))
  if (index >= 0) rows[index] = row
  else rows.unshift(row)
  persist(table)
}

export function deleteMasterRow(table: MasterTable, id: string) {
  const rows = live[table] as Array<{ id: string }>
  const index = rows.findIndex((item) => item.id === id)
  if (index >= 0) rows.splice(index, 1)
  persist(table)
}

export function restoreMasterTable(table: MasterTable) {
  replace(table, defaults[table].map((row) => ({ ...row })) as never)
  const next = read()
  delete next[table]
  localStorage.setItem(KEY, JSON.stringify(next))
  version += 1
  listeners.forEach((listener) => listener())
}

export function isDefaultRow(table: MasterTable, id: string) {
  return (defaults[table] as Array<{ id: string }>).some((row) => row.id === id)
}

/** The administrator's changes to the lists, for the backup file. */
export function masterEdits(): Record<string, unknown> {
  return read()
}

/** Puts back the lists from a backup file; a list the file does not mention returns to the standard one. */
export function restoreMasterEdits(edits: unknown) {
  const clean: Record<string, unknown> = {}
  for (const table of MASTER_TABLES) {
    const rows = edits && typeof edits === 'object' ? (edits as Record<string, unknown>)[table] : undefined
    if (Array.isArray(rows)) clean[table] = rows
    replace(table, (Array.isArray(rows) ? rows : defaults[table].map((row) => ({ ...row }))) as never)
  }
  localStorage.setItem(KEY, JSON.stringify(clean))
  version += 1
  listeners.forEach((listener) => listener())
}

/** Re-renders the caller whenever master data changes. */
export function useMasterVersion() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => version,
  )
}

/** A readable, unique id for a new row, e.g. "block-gaya-tikari". */
export function newMasterId(table: MasterTable, name: string, prefix = '') {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32) || 'item'
  const base = prefix ? `${prefix}-${slug}` : slug
  const taken = new Set((live[table] as Array<{ id: string }>).map((row) => row.id))
  let id = base
  for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`
  return id
}
