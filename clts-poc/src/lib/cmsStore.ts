import { useEffect, useState } from 'react'
import cmsJson from '../data/cms.json'
import type { CmsData, CmsItem } from '../store/types.ts'

const KEY = 'clts-poc-cms'
const seed = cmsJson as CmsData

function valid(data: unknown): data is CmsData {
  if (!data || typeof data !== 'object') return false
  const row = data as CmsData
  return Array.isArray(row.items) && Boolean(row.contact?.address && row.contact.phone && row.contact.email)
}

export function readCms(): CmsData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return structuredClone(seed)
    const parsed = JSON.parse(raw) as unknown
    return valid(parsed) ? parsed : structuredClone(seed)
  } catch {
    return structuredClone(seed)
  }
}

export function saveCms(data: CmsData) {
  localStorage.setItem(KEY, JSON.stringify(data))
  window.dispatchEvent(new Event('clts-cms'))
}

export function restoreCms() {
  localStorage.removeItem(KEY)
  window.dispatchEvent(new Event('clts-cms'))
}

export function newCmsId(kind: CmsItem['kind']) {
  return `${kind.slice(0, 1)}-${crypto.randomUUID().slice(0, 8)}`
}

/** Public pages re-read the notices after the administrator saves them. */
export function useCms() {
  const [cms, setCms] = useState(readCms)
  useEffect(() => {
    const refresh = () => setCms(readCms())
    window.addEventListener('clts-cms', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('clts-cms', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])
  return cms
}
