import { canvasJpeg, createPdf, wrap } from '../planPdf'
import { ageOf, dayLabel, sexLabel } from '../patients/model'
import type { Patient } from '../types'
import type { Selection } from './AssessmentEvolution'
import { difference, metricsFor, signed, withUnit, type Metric } from './metrics'
import { findProtocol } from './protocols'
import { report } from './report'

const WIDTH = 1240
const HEIGHT = 1754
const MARGIN = 80
const INK = '#1c2a24'
const MUTED = '#5b6b64'

export function makeAssessmentPdf(patient: Patient, { first, previous, current, range }: Selection) {
  const pages: Uint8Array[] = []
  let canvas!: HTMLCanvasElement
  let ctx!: CanvasRenderingContext2D
  let y = 0
  const font = (size: number, bold = false) => { ctx.font = `${bold ? 'bold ' : ''}${size}px Arial` }
  function newPage() {
    canvas = document.createElement('canvas'); canvas.width = WIDTH; canvas.height = HEIGHT
    ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, WIDTH, HEIGHT)
    ctx.fillStyle = '#7fc4a3'; ctx.fillRect(MARGIN, 70, 10, 70)
    ctx.fillStyle = INK; font(40, true); ctx.fillText('Avaliação antropométrica', MARGIN + 30, 105)
    ctx.fillStyle = MUTED; font(22); ctx.fillText(patient.name, MARGIN + 30, 138)
    y = 200
  }
  function space(height: number) { if (y + height > HEIGHT - MARGIN) { pages.push(canvasJpeg(canvas)); newPage() } }
  function text(value: string, size = 22, options: { bold?: boolean; color?: string; gap?: number } = {}) {
    font(size, options.bold)
    for (const line of wrap(ctx, value, WIDTH - MARGIN * 2)) {
      space(size * 1.45)
      font(size, options.bold); ctx.fillStyle = options.color ?? INK; ctx.fillText(line, MARGIN, y); y += size * 1.45
    }
    y += options.gap ?? 4
  }

  newPage()
  const data = current.assessment
  const age = ageOf(patient.birthDate)
  text([sexLabel(patient.sex), age !== null && `${age} anos`].filter(Boolean).join(', ') || 'Sexo e idade não informados')
  text(`Data da avaliação: ${dayLabel(current.date)}`)
  text(`Profissional responsável: ${data?.professional || 'Não informado'}`)
  text(`Protocolo: ${data?.composition?.protocolName ?? 'Sem cálculo de composição corporal'}`)
  text(`Equipamento: ${data?.equipment || 'Não informado'}`, 22, { gap: 24 })

  for (const group of report(current, patient)) {
    text(group.title, 26, { bold: true, gap: 6 })
    for (const item of group.rows) text(`${item.label}: ${item.value}${item.status ? ` (${item.status.text})` : ''}`, 20, { gap: 2 })
    y += 14
  }

  const columns = [MARGIN, 500, 665, 830, 995]
  const row = (cells: string[], bold = false) => {
    font(19, bold)
    const name = wrap(ctx, cells[0], 400)
    const height = Math.max(1, name.length) * 26 + 14
    space(height)
    font(19, bold); ctx.fillStyle = INK
    name.forEach((line, index) => ctx.fillText(line, MARGIN, y + index * 26))
    cells.slice(1).forEach((value, index) => ctx.fillText(value, columns[index + 1], y))
    y += height
    ctx.fillStyle = '#e1e8e4'; ctx.fillRect(MARGIN, y - 28, WIDTH - MARGIN * 2, 1)
  }
  const value = (metric: Metric, entry: typeof current | undefined) => { const v = entry ? metric.get(entry) : null; return v === null ? '—' : withUnit(v, metric.unit) }
  text('Comparação', 28, { bold: true, gap: 16 })
  row(['Medida', 'Primeira', 'Anterior', 'Atual', 'Diferença*'], true)
  row(['Data', dayLabel(first.date), previous ? dayLabel(previous.date) : '—', dayLabel(current.date), ''])
  for (const metric of metricsFor([first, ...(previous ? [previous] : []), current])) {
    const change = difference(metric, previous, current)
    row([metric.label, value(metric, first), value(metric, previous), value(metric, current), change === null ? '—' : signed(change, metric.unit)])
  }
  text('* Diferença entre a avaliação atual e a anterior. Gordura e massas só são comparadas dentro do mesmo protocolo.', 17, { color: MUTED, gap: 24 })

  const protocolId = data?.composition?.protocolId
  const used = new Set([first, previous, current].map((item) => item?.assessment?.composition?.protocolName).filter(Boolean))
  if (used.size > 1) text(`Atenção: as avaliações usam protocolos diferentes (${[...used].join('; ')}).`, 19, { color: '#9c3555', gap: 20 })

  for (const metric of metricsFor(range).filter((m) => ['weight', 'waist', 'skinfoldSum', 'bodyFat', 'fatMass', 'leanMass'].includes(m.id))) {
    const entries = metric.group === 'basic' || metric.group === 'circumference' ? range : range.filter((item) => item.assessment?.composition?.protocolId === protocolId)
    const points = entries.flatMap((entry) => { const v = metric.get(entry); return v === null ? [] : [{ date: dayLabel(entry.date), v }] })
    if (points.length < 2) continue
    space(300)
    text(`${metric.label}${metric.unit ? ` (${metric.unit})` : ''}`, 22, { bold: true })
    const top = y + 20; const height = 170; const left = MARGIN + 30; const width = WIDTH - MARGIN * 2 - 60
    const min = Math.min(...points.map((p) => p.v)); const max = Math.max(...points.map((p) => p.v)); const spread = max - min || 1
    const at = (index: number) => ({ x: left + width * index / (points.length - 1), y: top + height - (points[index].v - min) / spread * height })
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath()
    points.forEach((_, index) => { const p = at(index); if (index) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y) })
    ctx.stroke()
    const step = Math.ceil(points.length / 7)
    points.forEach((point, index) => {
      const p = at(index)
      ctx.fillStyle = '#7fc4a3'; ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      if (index % step && index !== points.length - 1) return
      ctx.textAlign = 'center'; font(17, true); ctx.fillStyle = INK; ctx.fillText(withUnit(point.v, ''), p.x, p.y - 15)
      font(15); ctx.fillStyle = MUTED; ctx.fillText(point.date, p.x, top + height + 34); ctx.textAlign = 'left'
    })
    y = top + height + 80
  }

  const protocol = protocolId ? findProtocol(protocolId) : undefined
  if (protocol) {
    text('Método e referências', 24, { bold: true, gap: 10 })
    text(protocol.population, 17, { color: MUTED, gap: 8 })
    protocol.references.forEach((reference) => text(reference, 17, { color: MUTED, gap: 6 }))
    text('Percentuais obtidos por dobras cutâneas são estimativas, com margem de erro.', 17, { color: MUTED, gap: 16 })
  }
  if (current.notes) { text('Observações', 24, { bold: true }); text(current.notes, 20, { gap: 16 }) }
  text('Avaliação sem validade clínica até supervisão profissional. Contém dados de saúde.', 17, { color: MUTED })
  pages.push(canvasJpeg(canvas))
  const name = patient.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()
  return new File([createPdf(pages, WIDTH, HEIGHT)], `avaliacao-${name}-${current.date}.pdf`, { type: 'application/pdf' })
}
