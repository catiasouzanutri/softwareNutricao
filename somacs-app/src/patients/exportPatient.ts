import { DISCLAIMER } from '../storage'
import { buildTimeline, dayLabel, fieldGroups, fieldValue, legalBases, measureText, patientFields, type PatientFile } from './model'

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
const fileName = (name: string) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'paciente'

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url; link.download = name; link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportJson(file: PatientFile) {
  const { access, ...content } = file
  const data = { app: 'SOMACS', tipo: 'ficha-do-paciente', formato: 1, exportadoEm: new Date().toISOString(), contaVinculada: access.state === 'linked', ...content }
  download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `ficha-${fileName(file.patient.name)}.json`)
}

/** Versão para ler, imprimir ou entregar à pessoa. Todo texto digitado é escapado. */
export function patientHtml(file: PatientFile) {
  const { patient } = file
  const list = (title: string, rows: [string, string][]) => rows.length ? `<h2>${escape(title)}</h2><dl>${rows.map(([label, text]) => `<dt>${escape(label)}</dt><dd>${escape(text) || 'Não informado'}</dd>`).join('')}</dl>` : ''
  const body = [
    ...fieldGroups.map((group) => list(group.label, patientFields.filter((field) => field.group === group.id).map((field) => [field.label, fieldValue(patient, field)]))),
    list('Consultas', file.consultations.map((item) => [`${dayLabel(item.date)}, ${item.kind}`, [item.notes, item.conduct && `Conduta: ${item.conduct}`].filter(Boolean).join('\n')])),
    list('Avaliações antropométricas', file.measurements.map((item) => [dayLabel(item.date), [measureText(item), item.assessment && `Profissional: ${item.assessment.professional}`, item.assessment?.composition && `Protocolo: ${item.assessment.composition.protocolName}`, item.assessment?.equipment && `Equipamento: ${item.assessment.equipment}`, item.notes].filter(Boolean).join('\n')])),
    list('Planos alimentares', (file.plans ?? []).map((plan) => [`${plan.name}, versão ${plan.versionNumber}, ${dayLabel(plan.savedAt)}`, plan.meals.map((meal) => `${meal.time} ${meal.name}: ${meal.foods.map((food) => `${food.name} ${food.quantity} ${food.unit}`.trim()).join('; ')}`).join('\n')])),
    list('Metas', file.goals.map((goal) => [goal.title, [goal.status === 'open' ? 'Em andamento' : `${goal.status === 'done' ? 'Alcançada' : 'Encerrada'} em ${dayLabel(goal.closedOn)}`, goal.details].filter(Boolean).join('\n')])),
    list('Diário alimentar', file.diary.map((item) => [`${dayLabel(item.date)} ${item.time} ${item.meal}`.trim(), [item.description, item.notes].filter(Boolean).join('\n')])),
    list('Documentos anexados', file.documents.map((item) => [item.title, `${item.kind}, ${dayLabel(item.date)}, arquivo ${item.fileName}`])),
    list('Privacidade', file.privacy.map((item) => [item.purpose, `${legalBases[item.legalBasis].label} (${legalBases[item.legalBasis].article}), ${dayLabel(item.date)}, ${item.grantedBy}, ${item.channel}, aviso ${item.noticeVersion}${item.revokedAt ? `\nEncerrado em ${dayLabel(item.revokedAt)}. ${item.revokedReason}` : ''}`])),
    list('Linha do tempo', buildTimeline(file).map((item) => [dayLabel(item.at), [item.title, item.text].filter(Boolean).join('. ')])),
  ].join('')
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ficha de ${escape(patient.name)}</title><style>body{max-width:760px;margin:32px auto;padding:0 20px;color:#2a1230;font:16px/1.5 "Fira Sans","Trebuchet MS",sans-serif}h1,h2{font-family:Bitter,Rockwell,Georgia,serif}h2{margin:32px 0 8px;padding-top:12px;border-top:3px solid #f4b41a}dt{margin-top:12px;font-weight:600}dd{margin:0;white-space:pre-line;overflow-wrap:anywhere}footer{margin-top:40px;color:#62566a;font-size:14px}</style><h1>${escape(patient.name)}</h1><p>Ficha exportada em ${new Date().toLocaleString('pt-BR')}.</p>${body}<footer>Contém dados pessoais e de saúde. Guarde em local protegido. ${escape(DISCLAIMER)}</footer></html>`
}
export const exportHtml = (file: PatientFile) => download(new Blob([patientHtml(file)], { type: 'text/html' }), `ficha-${fileName(file.patient.name)}.html`)
