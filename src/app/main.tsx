import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/figtree/400.css'
import '@fontsource/figtree/500.css'
import '@fontsource/figtree/600.css'
import '@fontsource/figtree/700.css'
import '@fontsource/noto-sans-jp/japanese-400.css'
import '../presentation/styles/index.css'
import App from './App.tsx'

let hadController = Boolean(navigator.serviceWorker?.controller)
let refreshing = false

navigator.serviceWorker?.addEventListener('controllerchange', () => {
  if (!hadController) {
    hadController = true
    return
  }

  if (refreshing) return

  refreshing = true
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
