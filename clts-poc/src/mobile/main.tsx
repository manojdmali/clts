// Entry point of the CLTS Field mobile web app, served at /mobile/.
// It uses the same store, seed JSON and workflow as the web portal; channel="mobile" keeps the
// phone's sign-in separate and tags its audit entries, while case data stays shared and live.

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import '../i18n/index.ts'
import { StoreProvider } from '../store/Store.tsx'
import { MobileApp } from './MobileApp.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider channel="mobile">
      <MobileApp />
    </StoreProvider>
  </StrictMode>,
)

// The service worker shows system notifications (required on Android) and keeps the app shell
// available offline. It only controls /mobile/.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL
    navigator.serviceWorker.register(`${base}mobile/sw.js`, { scope: `${base}mobile/` }).catch(() => {
      // Without it the app still works; banners appear on screen and notifications use the page.
    })
  })
}
