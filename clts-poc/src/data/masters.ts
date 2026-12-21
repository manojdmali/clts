import actsJson from '../data/acts.json'
import extraBlocksJson from '../data/extra-blocks.json'
import extraStationsJson from '../data/extra-stations.json'
import districtsJson from '../data/districts.json'
import usersJson from '../data/users.json'
import type { Act, Block, District, Station, User } from '../store/types.ts'

export const districts = districtsJson as District[]
export const users = usersJson as User[]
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

export function districtById(id: string) {
  return districts.find((district) => district.id === id)
}

export function blockById(id: string) {
  return blocks.find((block) => block.id === id)
}

export function stationById(id: string) {
  return stations.find((station) => station.id === id)
}

export function actById(id: string) {
  return acts.find((act) => act.id === id)
}

export function userById(id: string) {
  return users.find((user) => user.id === id)
}

export function blocksFor(districtId: string) {
  return blocks.filter((block) => block.districtId === districtId)
}

export function stationsFor(districtId: string) {
  return stations.filter((station) => station.districtId === districtId)
}
