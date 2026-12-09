import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthApplication } from './auth/AuthApplication'

const supabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.error('Não foi possível ativar o modo instalável do BozzFit.', error)
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {supabaseConfigured ? <AuthApplication /> : <App />}
  </StrictMode>,
)
