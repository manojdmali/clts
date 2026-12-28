const KEY = 'clts-poc-files'
/** Keep one stored file small enough for the browser demo store. */
export const FILE_LIMIT = 1_500_000

type Stored = Record<string, string>

function readAll(): Stored {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Stored) : {}
  } catch {
    return {}
  }
}

export function saveStoredFile(name: string, dataUrl: string) {
  if (!name || !dataUrl) return
  const next = { ...readAll(), [name]: dataUrl }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // The demo still keeps the file name when the browser store is full.
  }
}

export function storedFile(name: string) {
  return name ? readAll()[name] ?? '' : ''
}

export function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
