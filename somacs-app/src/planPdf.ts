import type { Patient, PlanDraft, PlanVersion } from './types'
import { DISCLAIMER, formatDate, formatNumber, totalsForFoods } from './storage'

type PdfPage = { canvas: HTMLCanvasElement; jpeg: Uint8Array }

export function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word }
    else line = next
  }
  if (line) lines.push(line)
  return lines
}

export function canvasJpeg(canvas: HTMLCanvasElement) {
  const encoded = canvas.toDataURL('image/jpeg', .86).split(',')[1]
  const binary = atob(encoded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

function ascii(text: string) { return new TextEncoder().encode(text) }
function joinBytes(parts: Uint8Array[]) {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
  let offset = 0
  parts.forEach((part) => { result.set(part, offset); offset += part.length })
  return result
}

export function createPdf(images: Uint8Array[], width: number, height: number) {
  const objects: Uint8Array[] = []
  objects[1] = ascii('<< /Type /Catalog /Pages 2 0 R >>')
  const pageIds = images.map((_, index) => 3 + index * 3)
  objects[2] = ascii(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${images.length} >>`)
  images.forEach((jpeg, index) => {
    const pageId = pageIds[index]
    const contentId = pageId + 1
    const imageId = pageId + 2
    objects[pageId] = ascii(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`)
    const command = ascii('q 595 0 0 842 0 0 cm /Im0 Do Q')
    objects[contentId] = joinBytes([ascii(`<< /Length ${command.length} >>\nstream\n`), command, ascii('\nendstream')])
    objects[imageId] = joinBytes([ascii(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, ascii('\nendstream')])
  })
  const chunks: Uint8Array[] = [ascii('%PDF-1.4\n% BozzFit\n')]
  const offsets = [0]
  let length = chunks[0].length
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = length
    const object = joinBytes([ascii(`${id} 0 obj\n`), objects[id], ascii('\nendobj\n')])
    chunks.push(object)
    length += object.length
  }
  const xrefOffset = length
  const xref = [`xref\n0 ${objects.length}\n`, '0000000000 65535 f \n', ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`), `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`].join('')
  chunks.push(ascii(xref))
  return joinBytes(chunks)
}

export function makePlanPdf(patient: Patient, plan: PlanDraft | PlanVersion) {
  const width = 1240
  const height = 1754
  const margin = 94
  const pages: PdfPage[] = []
  let canvas: HTMLCanvasElement
  let ctx: CanvasRenderingContext2D
  let y = 0

  function newPage() {
    canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = '#a9c48f'; ctx.fillRect(margin, 84, 12, 94)
    ctx.fillStyle = '#26361f'; ctx.font = 'bold 48px Arial'; ctx.fillText('BozzFit', margin + 34, 130)
    ctx.fillStyle = '#586750'; ctx.font = '22px Arial'; ctx.fillText('PLANO ALIMENTAR', margin + 34, 164)
    ctx.fillStyle = '#a9c48f'; ctx.fillRect(margin, 202, width - margin * 2, 3)
    y = 258
    if (pages.length) { ctx.fillStyle = '#586750'; ctx.font = '18px Arial'; ctx.fillText(`${patient.name} · ${plan.name || 'Plano alimentar'} (continuação)`, margin, y); y += 48 }
  }

  function savePage() {
    pages.push({ canvas, jpeg: canvasJpeg(canvas) })
  }

  function ensureSpace(lines = 1, lineHeight = 36) {
    if (y + lines * lineHeight > height - margin) { savePage(); newPage() }
  }

  function paragraph(text: string, options: { size?: number; bold?: boolean; color?: string; indent?: number; gap?: number } = {}) {
    const size = options.size ?? 27
    ctx.font = `${options.bold ? 'bold ' : ''}${size}px Arial`
    const x = margin + (options.indent ?? 0)
    const lines = wrap(ctx, text, width - margin * 2 - (options.indent ?? 0))
    for (const line of lines) {
      ensureSpace(1, size * 1.45)
      ctx.font = `${options.bold ? 'bold ' : ''}${size}px Arial`; ctx.fillStyle = options.color ?? '#26361f'
      ctx.fillText(line, x, y); y += size * 1.45
    }
    y += options.gap ?? 5
  }

  newPage()
  paragraph(plan.name || 'Plano alimentar', { size: 43, bold: true, gap: 5 })
  paragraph(`${patient.name} · ${'versionNumber' in plan ? `Versão ${plan.versionNumber}` : 'Rascunho'} · ${formatDate(new Date().toISOString())}`, { size: 22, color: '#586750', gap: 25 })
  const meals = [...plan.meals].sort((a,b) => (a.time || '99:99').localeCompare(b.time || '99:99'))
  const dayTotals = totalsForFoods(meals.flatMap((meal) => meal.foods))
  paragraph('RESUMO DO DIA', { size: 22, bold: true, color: '#415a34', gap: 5 })
  paragraph(nutrientLine(dayTotals), { size: 24, gap: 16 })
  if (plan.proteinTarget) paragraph(`Meta de proteína registrada: ${plan.proteinTarget} g`, { size: 23, color: '#415a34', gap: 14 })
  if (plan.observations.trim()) { paragraph('Observações', { size: 27, bold: true, color: '#415a34' }); paragraph(plan.observations, { size: 23, gap: 16 }) }
  if (!meals.length) paragraph('Nenhuma refeição adicionada.', { size: 23 })
  for (const meal of meals) {
    paragraph(`${meal.name || 'Refeição'}${meal.time ? ` · ${meal.time}` : ''}`, { size: 30, bold: true, color: '#415a34', gap: 5 })
    if (!meal.foods.length) paragraph('Nenhum alimento cadastrado.', { size: 22, indent: 16 })
    for (const food of meal.foods) {
      const amount = food.quantity ? `${food.quantity} ${food.unit} · ` : ''
      paragraph(`${amount}${food.name || 'Alimento'}`, { size: 24, bold: true, indent: 16, gap: 0 })
      const macro = [food.calories && `${food.calories} kcal`, food.protein && `${food.protein} g proteína`, food.carbohydrates && `${food.carbohydrates} g carboidrato`, food.fat && `${food.fat} g gordura`].filter(Boolean).join(' · ')
      if (macro) paragraph(macro, { size: 20, color: '#586750', indent: 32, gap: 2 })
      if (food.substitutions) paragraph(`Trocas equivalentes: ${food.substitutions}`, { size: 20, color: '#586750', indent: 32, gap: 2 })
    }
    const mealTotals = totalsForFoods(meal.foods)
    if (mealTotals.hasValues) paragraph(`Total da refeição: ${nutrientLine(mealTotals)}`, { size: 21, bold: true, indent: 16, gap: 18 })
    else y += 16
  }
  paragraph(DISCLAIMER, { size: 18, color: '#586750', gap: 8 })
  savePage()
  return new File([createPdf(pages.map((page) => page.jpeg), width, height)], `BozzFit-${patient.name.replace(/[^a-z0-9]/gi, '-')}.pdf`, { type: 'application/pdf' })
}

function nutrientLine(totals: ReturnType<typeof totalsForFoods>) {
  return [totals.availability.calories && `${formatNumber(totals.calories)} kcal`, totals.availability.protein && `${formatNumber(totals.protein)} g proteína`, totals.availability.carbohydrates && `${formatNumber(totals.carbohydrates)} g carboidrato`, totals.availability.fat && `${formatNumber(totals.fat)} g gordura`].filter(Boolean).join(' · ') || 'Sem totais nutricionais preenchidos.'
}
