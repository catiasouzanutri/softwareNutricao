import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { BrandMark } from './components/NutriPulseShell'
import { productName } from './branding'
import { PATIENT_KEY, PATIENT_PAGE, tokenFrom } from './cloud/patientLink'
import { PatientShareView } from './cloud/PatientShareView'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch((error: unknown) => console.error(error)) })
}

// Página do paciente: não tem login nem leva o código do Consultório.
function PatientApp() {
  const [token, setToken] = useState(() => tokenFrom(window.location.hash) ?? localStorage.getItem(PATIENT_KEY))
  const [text, setText] = useState('')
  const [invalid, setInvalid] = useState(false)
  if (token) return <PatientShareView token={token} />
  return <main className="cloud-login">
    <BrandMark />
    <h1>{productName}</h1>
    <p>Cole aqui o link que seu nutricionista enviou.</p>
    <form onSubmit={(event) => {
      event.preventDefault()
      const found = tokenFrom(text)
      if (!found) { setInvalid(true); return }
      window.history.replaceState(null, '', `${PATIENT_PAGE}#p=${found}`)
      setToken(found)
    }}>
      <input aria-label="Link do paciente" value={text} onChange={(event) => { setText(event.target.value); setInvalid(false) }} placeholder="https://…" autoCapitalize="none" autoCorrect="off" />
      <button className="button button-primary" type="submit">Abrir</button>
    </form>
    {invalid && <p role="alert" className="cloud-error">Esse link não parece completo. Copie a mensagem inteira e cole de novo.</p>}
  </main>
}

createRoot(document.getElementById('root')!).render(<StrictMode><PatientApp /></StrictMode>)
