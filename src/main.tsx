import '@fontsource-variable/outfit'
/* Global styles first, so each component's own styles can refine the shared controls */
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)

/* Production builds cache themselves for offline use; see the service worker in vite.config.ts */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* Offline support is a bonus; the app works without it */
    })
  })
}
