// Device helpers for the field app: GPS with a safe fallback, and photo watermarking.

export interface Position {
  lat: number
  lng: number
  accuracy: number
  source: 'device' | 'sample'
}

/** Sample coordinates (Gaya) used when the device cannot or will not share location. */
export const SAMPLE_POSITION: Position = { lat: 24.796, lng: 84.991, accuracy: 0, source: 'sample' }

export function getPosition(timeoutMs = 8000): Promise<Position> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) {
      resolve(SAMPLE_POSITION)
      return
    }
    let done = false
    const finish = (value: Position) => {
      if (done) return
      done = true
      resolve(value)
    }
    const timer = window.setTimeout(() => finish(SAMPLE_POSITION), timeoutMs + 500)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        window.clearTimeout(timer)
        finish({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy),
          source: 'device',
        })
      },
      () => {
        window.clearTimeout(timer)
        finish(SAMPLE_POSITION)
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 },
    )
  })
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load failed'))
    img.src = src
  })
}

/**
 * Draws the photo onto a small canvas with a timestamp + GPS band at the bottom and returns a JPEG data URL.
 * Kept small (max 480 px wide) so it fits in browser storage for the demo.
 */
export async function watermarkPhoto(source: File | string, lines: string[], maxWidth = 480): Promise<string> {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source)
  try {
    const img = await loadImage(url)
    const naturalW = img.naturalWidth || 480
    const naturalH = img.naturalHeight || 360
    // Shrink camera photos; enlarge small images (like the sample) so the stamp keeps a readable size.
    const scale = Math.min(4, maxWidth / naturalW)
    const width = Math.round(naturalW * scale)
    const height = Math.round(naturalH * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return ''
    ctx.fillStyle = '#e2e8f0'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    const fontSize = Math.max(11, Math.round(width / 34))
    const pad = Math.round(fontSize * 0.6)
    const band = lines.length * (fontSize + 4) + pad * 2
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
    ctx.fillRect(0, height - band, width, band)
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 ${fontSize}px "Noto Sans", system-ui, sans-serif`
    ctx.textBaseline = 'top'
    lines.forEach((line, index) => {
      ctx.fillText(line, pad, height - band + pad + index * (fontSize + 4), width - pad * 2)
    })
    return canvas.toDataURL('image/jpeg', 0.72)
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(url)
  }
}
