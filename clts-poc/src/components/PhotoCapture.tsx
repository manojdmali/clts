// Child photograph: drop or choose a picture, see it large, and preview how it sits on the ID card.
// Pictures are scaled down before saving so the record stays small enough for this browser.

import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Camera, ImagePlus, Maximize2, RefreshCw, Trash2, UserRound } from 'lucide-react'
import { Modal } from './Modal.tsx'

const MAX_SIDE = 600
const MAX_BYTES = 8 * 1024 * 1024

/** Reads an image file and returns a JPEG data URL no larger than MAX_SIDE on its long side. */
export function shrinkImage(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.86))
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('not an image'))
    }
    image.src = url
  })
}

export function PhotoCapture({
  dataUrl,
  fileName,
  childName,
  onChange,
  onSample,
}: {
  dataUrl: string
  fileName: string
  childName: string
  onChange: (next: { dataUrl: string; fileName: string }) => void
  onSample: () => void
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [large, setLarge] = useState(false)
  const kb = dataUrl ? Math.round((dataUrl.length * 3) / 4 / 1024) : 0

  async function take(file: File | undefined) {
    setError('')
    if (!file) return
    if (!file.type.startsWith('image/')) return setError(t('photo.notImage'))
    if (file.size > MAX_BYTES) return setError(t('photo.tooLarge'))
    try {
      onChange({ dataUrl: await shrinkImage(file), fileName: file.name })
    } catch {
      setError(t('photo.notImage'))
    }
  }

  return (
    <div className="grid content-start gap-2">
      <p className="text-xs font-semibold tracking-wide text-slate-700">{t('photo.title')}</p>
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          void take(event.dataTransfer.files?.[0])
        }}
        className={`group relative aspect-[3/4] w-full overflow-hidden rounded-2xl border-2 transition ${
          dataUrl ? 'border-brand-700 bg-white' : dragging ? 'border-dashed border-brand-600 bg-brand-50' : 'border-dashed border-slate-300 bg-slate-50'
        }`}
      >
        {dataUrl ? (
          <>
            <img src={dataUrl} alt={childName ? t('photo.alt', { name: childName }) : t('photo.title')} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => setLarge(true)}
              className="no-print absolute inset-0 flex items-end justify-center bg-gradient-to-t from-black/55 via-transparent to-transparent pb-3 opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-ink">
                <Maximize2 size={13} aria-hidden /> {t('photo.viewLarge')}
              </span>
            </button>
          </>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">
              <UserRound size={28} aria-hidden />
            </span>
            <span className="text-sm font-semibold text-slate-700">{t('photo.drop')}</span>
            <span className="text-[11px] text-slate-500">{t('photo.formats')}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(event) => void take(event.target.files?.[0])} />
      {dataUrl ? (
        <p className="truncate text-[11px] text-slate-500" title={fileName}>
          {fileName || t('photo.title')} · {kb} KB
        </p>
      ) : null}
      {error ? <p className="text-xs font-semibold text-red-700">{error}</p> : null}
      <div className="no-print grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => input.current?.click()} className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-2 text-xs font-bold text-white hover:bg-brand-800">
          {dataUrl ? <RefreshCw size={14} aria-hidden /> : <ImagePlus size={14} aria-hidden />}
          {dataUrl ? t('photo.replace') : t('photo.choose')}
        </button>
        <button type="button" onClick={onSample} className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-slate-300 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
          <Camera size={13} aria-hidden /> {t('photo.sample')}
        </button>
        <button
          type="button"
          disabled={!dataUrl}
          onClick={() => onChange({ dataUrl: '', fileName: '' })}
          className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-red-200 px-2 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
        >
          <Trash2 size={13} aria-hidden /> {t('photo.remove')}
        </button>
      </div>
      <ul className="no-print grid gap-0.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
        <li>• {t('photo.tip1')}</li>
        <li>• {t('photo.tip2')}</li>
        <li>• {t('photo.tip3')}</li>
      </ul>

      <Modal open={large} onClose={() => setLarge(false)} size="lg" icon={<Camera size={18} aria-hidden />} title={childName || t('photo.title')} subtitle={`${fileName} · ${kb} KB`}>
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_15rem]">
          <img src={dataUrl} alt="" className="mx-auto max-h-[65vh] w-auto rounded-xl border border-slate-200 object-contain" />
          <div className="grid gap-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('photo.onCard')}</p>
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-gradient-to-br from-amber-50 to-white p-3">
              <img src={dataUrl} alt="" className="h-20 w-16 rounded-md border border-slate-300 object-cover" />
              <div className="min-w-0 text-xs">
                <p className="font-bold text-ink">{childName || '—'}</p>
                <p className="text-slate-500">{t('photo.cardNote')}</p>
              </div>
            </div>
            <p className="text-xs text-slate-500">{t('photo.stored')}</p>
          </div>
        </div>
      </Modal>
    </div>
  )
}
