import { RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'

/** Coleção pública de frases em português (github.com/devmatheusguerra/frasesJSON), servida pelo jsDelivr. */
const QUOTES_URL = 'https://cdn.jsdelivr.net/gh/devmatheusguerra/frasesJSON@main/frases.json'

interface Quote { frase: string; autor?: string }

// aparece enquanto carrega ou quando não há internet
const offlineQuote: Quote = { frase: 'Um passo de cada vez também leva longe.' }

let request: Promise<Quote[]> | null = null

function loadQuotes() {
  request ??= fetch(QUOTES_URL)
    .then(async (response) => {
      if (!response.ok) throw new Error('Frases indisponíveis')
      const list: unknown = await response.json()
      return Array.isArray(list) ? list.filter((item): item is Quote => typeof item?.frase === 'string') : []
    })
    .catch(() => { request = null; return [] })
  return request
}

/** Número do dia no horário local: muda à meia-noite e escolhe a frase daquele dia. */
function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

export function DailyQuote() {
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [day, setDay] = useState(dayNumber)
  const [skip, setSkip] = useState(0)

  useEffect(() => {
    let active = true
    void loadQuotes().then((list) => { if (active) setQuotes(list) })
    return () => { active = false }
  }, [day])

  // com a página aberta de um dia para o outro, troca sozinha
  useEffect(() => {
    const check = () => { const today = dayNumber(); if (today !== day) { setDay(today); setSkip(0) } }
    const timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [day])

  const quote = quotes.length ? quotes[(day + skip) % quotes.length] : offlineQuote

  return <span className="daily-quote">
    <span>“{quote.frase}”{typeof quote.autor === 'string' && quote.autor && <small> — {quote.autor}</small>}</span>
    <button type="button" className="icon-action" aria-label="Ver outra frase" title="Outra frase" onClick={() => setSkip(skip + 1)}><RefreshCw size={17} /></button>
  </span>
}
