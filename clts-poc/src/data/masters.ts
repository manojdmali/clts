import actsJson from '../data/acts.json'
import extraBlocksJson from '../data/extra-blocks.json'
import extraStationsJson from '../data/extra-stations.json'
import districtsJson from '../data/districts.json'
import usersJson from '../data/users.json'
import { sampleOfficers } from './sampleOfficers.ts'
import type { Act, Block, Committee, Department, District, Institution, Locale, SchemeDept, Station, User } from '../store/types.ts'

export const districts = districtsJson as District[]
/** The accounts the system starts with. The live list, with the administrator's changes, is in the store. */
const mainUsers = usersJson.map((user) => ({ ...user, active: true })) as User[]
export const seedUsers = import.meta.env.VITE_DEMO_MODE === 'off' ? mainUsers : [...mainUsers, ...sampleOfficers(districts, mainUsers)]
export const acts = actsJson as Act[]

const extraBlocks = extraBlocksJson as Block[]
const extraStations = extraStationsJson as Station[]

export const blocks: Block[] = [
  ...extraBlocks,
  ...districts.map((district) => ({
    id: `${district.id}-sadar`,
    districtId: district.id,
    name: `${district.name} Sadar`,
    nameHi: `${district.nameHi} सदर`,
  })),
]

export const stations: Station[] = [
  ...extraStations,
  ...districts.map((district) => ({
    id: `ps-${district.id}`,
    districtId: district.id,
    name: `${district.name} Kotwali`,
    nameHi: `${district.nameHi} कोतवाली`,
  })),
]

export const committees: Committee[] = districts.map((district) => ({
  id: `cwc-${district.id}`,
  districtId: district.id,
  name: `Child Welfare Committee, ${district.name}`,
  nameHi: `बाल कल्याण समिति, ${district.nameHi}`,
  phone: '',
  address: '',
}))

/** Sample institutions, one in each district, until the department gives the official list. */
export const institutions: Institution[] = [
  { id: 'shelter-gaya', districtId: 'gaya', name: 'Open Shelter, Gaya', nameHi: 'खुला आश्रय गृह, गया', kind: 'open_shelter', capacity: 25, phone: '' },
  ...districts.map((district) => ({
    id: `cci-${district.id}`,
    districtId: district.id,
    name: `Children's Home, ${district.name}`,
    nameHi: `बाल गृह, ${district.nameHi}`,
    kind: 'childrens_home' as const,
    capacity: 50,
    phone: '',
  })),
]

export const departments: Department[] = [
  { id: 'education', name: 'Education', nameHi: 'शिक्षा', phone: '' },
  { id: 'health', name: 'Health', nameHi: 'स्वास्थ्य', phone: '' },
  { id: 'social_welfare', name: 'Social welfare', nameHi: 'समाज कल्याण', phone: '' },
  { id: 'labour', name: 'Labour', nameHi: 'श्रम', phone: '' },
]

export function institutionById(id: string | undefined) {
  return institutions.find((item) => item.id === id)
}

export function committeeFor(districtId: string) {
  return committees.find((item) => item.districtId === districtId)
}

const inLocale = (locale: Locale, row: { name: string; nameHi: string } | undefined) => (row ? (locale === 'hi' ? row.nameHi || row.name : row.name) : '')

export function departmentLabel(id: SchemeDept, locale: Locale) {
  return inLocale(locale, departments.find((item) => item.id === id)) || id
}

export function institutionLabel(id: string | undefined, locale: Locale) {
  return inLocale(locale, institutionById(id)) || id || ''
}

export function committeeLabel(districtId: string, locale: Locale) {
  return inLocale(locale, committeeFor(districtId)) || inLocale(locale, districtById(districtId)) || districtId
}

export function districtById(id: string) {
  return districts.find((district) => district.id === id)
}

export function blockById(id: string) {
  return blocks.find((block) => block.id === id)
}

export function stationById(id: string) {
  return stations.find((station) => station.id === id)
}

const PLACES = { block: blocks, station: stations }

/** The name of a sub-district or police station. One that is not in the master list is kept as the officer typed it. */
export function placeName(kind: keyof typeof PLACES, value: string, locale: Locale) {
  return inLocale(locale, PLACES[kind].find((item) => item.id === value)) || value
}

/** What is stored for a typed name: the id when the district's list has the name, otherwise the text itself. */
export function placeId(kind: keyof typeof PLACES, districtId: string, typed: string) {
  const name = typed.trim().replace(/\s+/g, ' ')
  const same = (other: string) => other.toLowerCase() === name.toLowerCase()
  return PLACES[kind].find((item) => item.districtId === districtId && (same(item.name) || same(item.nameHi)))?.id ?? name
}

export function actById(id: string) {
  return acts.find((act) => act.id === id)
}

export function blocksFor(districtId: string) {
  return blocks.filter((block) => block.districtId === districtId)
}

export function stationsFor(districtId: string) {
  return stations.filter((station) => station.districtId === districtId)
}

/** Where an officer works: the institution, the committee, or the district. Empty for state officers. */
export function officerPlace(officer: User, locale: Locale) {
  if (officer.role === 'cci') return institutionLabel(officer.institutionId, locale)
  if (!officer.districtId) return ''
  if (officer.role === 'cwc') return committeeLabel(officer.districtId, locale)
  return inLocale(locale, districtById(officer.districtId)) || officer.districtId
}
