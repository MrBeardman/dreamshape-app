import ReactDOM from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import App from './App.tsx'

// reducedMotion="user": with the OS setting on, Motion skips transform/layout
// animation and keeps opacity, matching the CSS reduced-motion rules.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>
)

// Register Service Worker for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        console.log('✅ Service Worker registered:', registration.scope)
      })
      .catch((error) => {
        console.log('❌ Service Worker registration failed:', error)
      })
  })
}
