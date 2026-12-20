import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'

const SW_RELOAD_KEY = 'taku-life:sw-controller-reload'

function reloadOnceForUpdate() {
  try {
    if (sessionStorage.getItem(SW_RELOAD_KEY) === '1') return
    sessionStorage.setItem(SW_RELOAD_KEY, '1')
  } catch {
    // sessionStorage may be unavailable; still attempt a single in-memory reload.
  }
  window.location.reload()
}

function setupPwaUpdates() {
  if (!('serviceWorker' in navigator)) return

  const hadController = Boolean(navigator.serviceWorker.controller)
  let refreshing = false

  const reloadForUpdate = () => {
    if (!hadController || refreshing) return
    refreshing = true
    reloadOnceForUpdate()
  }

  navigator.serviceWorker.addEventListener('controllerchange', reloadForUpdate)

  registerSW({
    immediate: true,
    onNeedReload: reloadForUpdate,
  })
}

setupPwaUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
