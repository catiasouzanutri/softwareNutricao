import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { CloudGate } from './cloud/CloudGate'
import { PATIENT_KEY, PATIENT_PAGE, tokenFrom } from './cloud/patientLink'

const supabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.error('Não foi possível ativar o modo instalável do BozzFit.', error)
    })
  })
}

// Links já enviados (/#p=…) e ícones antigos de paciente vão para a página do paciente.
const linkToken = tokenFrom(window.location.hash)
const fromIcon = window.matchMedia('(display-mode: standalone)').matches
const savedToken = fromIcon && !localStorage.getItem('bozzfit-sync') ? localStorage.getItem(PATIENT_KEY) : null
if (linkToken || savedToken) window.location.replace(`${PATIENT_PAGE}#p=${linkToken ?? savedToken}`)
else createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {supabaseConfigured ? <CloudGate /> : <App />}
  </StrictMode>,
)
