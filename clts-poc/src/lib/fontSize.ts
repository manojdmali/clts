// The text size chosen by the reader. The home page, the sign-in page and the portal share this one choice.

import { useEffect, useState } from 'react'

export type FontStep = 'sm' | 'md' | 'lg'

export const FONT_STEPS: Array<{ id: FontStep; size: number; label: string }> = [
  { id: 'sm', size: 15, label: '-A' },
  { id: 'md', size: 16, label: 'A' },
  { id: 'lg', size: 18, label: 'A+' },
]

const KEY = 'clts-font'

function readStep(): FontStep {
  const saved = localStorage.getItem(KEY)
  // Older visits saved the size in pixels.
  return FONT_STEPS.find((step) => step.id === saved || String(step.size) === saved)?.id ?? 'md'
}

export function useFontSize() {
  const [step, setStep] = useState(readStep)
  useEffect(() => {
    document.documentElement.style.fontSize = `${FONT_STEPS.find((item) => item.id === step)!.size}px`
    localStorage.setItem(KEY, step)
  }, [step])
  return [step, setStep] as const
}
