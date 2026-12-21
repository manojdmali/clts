import { useEffect } from 'react'
import { publicUrl } from '../../lib/publicUrl.ts'

/** Public homepage: the CLTS portal design, with sign-in and card checks opening the app. */
export function PortalHome() {
  useEffect(() => {
    const previous = document.title
    document.title = 'Child Labour Tracking System (CLTS) — Government of Bihar'
    return () => {
      document.title = previous
    }
  }, [])

  return (
    <iframe
      title="Child Labour Tracking System"
      src={publicUrl('/portal.html')}
      className="fixed inset-0 h-dvh w-full border-0 bg-[#f4f6fb]"
    />
  )
}
