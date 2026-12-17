/** Resultados calculados automaticamente a partir do que foi medido, com as classificações de referência. */
import type { MeasurementEntry, Patient } from '../types'
import { ageOn, bmi, heightInCm, parseNumber, ratio, siteMean } from './calculations.ts'
import type { Sex } from './protocols.ts'

export type Tone = 'ok' | 'warn' | 'alert'
export interface Status { text: string; tone: Tone }
export interface Row { label: string; value: string; status?: Status }
export interface Group { title: string; rows: Row[] }

const status = (text: string, tone: Tone): Status => ({ text, tone })
const round = (value: number, places = 1) => Math.round(value * 10 ** places) / 10 ** places
const show = (value: number, unit = '') => `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}${unit === '%' ? '%' : unit && ` ${unit}`}`

/** Chumlea et al. (1985): estatura estimada pela altura do joelho, em cm. */
export function statureFromKnee(knee: number | null, age: number | null, sex: string) {
  if (!knee || age === null || (sex !== 'female' && sex !== 'male')) return null
  return round(sex === 'male' ? 64.19 - 0.04 * age + 2.02 * knee : 84.88 - 0.24 * age + 1.83 * knee)
}

/** OMS para adultos; a partir de 60 anos, Lipschitz (1994). Menores de 18 não são classificados. */
export function bmiStatus(value: number, age: number | null): Status | undefined {
  if (age !== null && age < 18) return undefined
  if (age !== null && age >= 60) return value < 22 ? status('Magreza', 'warn') : value <= 27 ? status('Eutrófico', 'ok') : status('Excesso de peso', 'alert')
  if (value < 18.5) return status('Baixo peso', 'warn')
  if (value < 25) return status('Eutrófico', 'ok')
  if (value < 30) return status('Pré-obeso', 'warn')
  return status(value < 35 ? 'Obesidade grau I' : value < 40 ? 'Obesidade grau II' : 'Obesidade grau III', 'alert')
}

/** Lohman (1992), adultos. */
export function fatStatus(value: number, sex: Sex): Status {
  const [risk, average, high] = sex === 'male' ? [5, 15, 25] : [8, 23, 32]
  if (value <= risk) return status('Risco por gordura muito baixa', 'alert')
  if (value >= high) return status('Risco por excesso de gordura', 'alert')
  if (value < average) return status('Abaixo da média', 'ok')
  return value < average + 1 ? status('Na média', 'ok') : status('Acima da média', 'warn')
}

/** OMS: circunferência da cintura. */
export function waistStatus(value: number, sex: Sex): Status {
  const [raised, high] = sex === 'male' ? [94, 102] : [80, 88]
  return value >= high ? status('Risco muito aumentado', 'alert') : value >= raised ? status('Risco aumentado', 'warn') : status('Baixo risco', 'ok')
}
/** OMS: relação cintura/quadril. */
export const whrStatus = (value: number, sex: Sex) => value >= (sex === 'male' ? 0.9 : 0.85) ? status('Risco aumentado', 'alert') : status('Baixo risco', 'ok')

export function conicity(waistCm: number | null, weight: number | null, heightCm: number | null) {
  return waistCm && weight && heightCm ? round(waistCm / 100 / (0.109 * Math.sqrt(weight / (heightCm / 100))), 2) : null
}
/** Pontos de corte de Pitanga & Lessa (2005). */
export const conicityStatus = (value: number, sex: Sex) => value >= (sex === 'male' ? 1.25 : 1.18) ? status('Risco aumentado', 'alert') : status('Baixo risco', 'ok')

export const armMuscle = (arm: number | null, triceps: number | null) => arm && triceps ? round(arm - Math.PI * triceps / 10, 2) : null

/** Guedes: peso com a mesma massa magra e 15% (homens) ou 25% (mulheres) de gordura. */
export const idealWeight = (lean: number, sex: Sex) => round(lean / (sex === 'male' ? 0.85 : 0.75), 2)

export function report(entry: MeasurementEntry, patient: Patient): Group[] {
  const data = entry.assessment
  const sex = patient.sex === 'female' || patient.sex === 'male' ? patient.sex : null
  const age = ageOn(patient.birthDate, entry.date)
  const site = (id: string) => parseNumber(data?.circumferences[id])
  const weight = parseNumber(entry.weight)
  const height = heightInCm(data?.height ?? '')
  const rows = () => {
    const list: Row[] = []
    const add = (label: string, value: number | null | undefined, unit = '', result?: Status) => { if (value !== null && value !== undefined) list.push({ label, value: show(value, unit), status: result }) }
    return { list, add }
  }

  const body = rows()
  body.add('Estatura', height ? round(height / 100, 2) : null, 'm')
  body.add('Altura do joelho', parseNumber(data?.kneeHeight), 'cm')
  body.add('Estatura estimada pelo joelho', statureFromKnee(parseNumber(data?.kneeHeight), age, patient.sex), 'cm')
  body.add('Peso atual', weight, 'kg')
  const usual = parseNumber(data?.usualWeight)
  body.add('Peso usual', usual, 'kg')
  body.add('Alteração de peso', weight && usual ? round((weight - usual) / usual * 100) : null, '%')
  if (height && (age === null || age >= 18)) {
    const [low, high] = age !== null && age >= 60 ? [22, 27] : [18.5, 24.9]
    body.list.push({ label: 'Peso saudável', value: `${show(round(low * (height / 100) ** 2))} a ${show(round(high * (height / 100) ** 2), 'kg')}` })
  }
  const imc = bmi(weight, height)
  body.add('IMC', imc, 'kg/m²', imc ? bmiStatus(imc, age) : undefined)

  const fat = rows()
  const result = data?.composition
  if (result) {
    fat.add('Gordura (dobras)', result.bodyFat, '%', fatStatus(result.bodyFat, result.sex))
    fat.add('Gordura absoluta', result.fatMass, 'kg')
    fat.add('Massa magra', result.leanMass, 'kg')
    if (result.leanMass !== null && weight) {
      const ideal = idealWeight(result.leanMass, result.sex)
      fat.add('Peso ideal (Guedes)', ideal, 'kg')
      fat.add('Peso em excesso', round(weight - ideal, 2), 'kg')
    }
  }
  const bio = parseNumber(data?.bioimpedance)
  fat.add('Gordura (bioimpedância)', bio, '%', bio && sex ? fatStatus(bio, sex) : undefined)
  const folds = Object.values(data?.skinfolds ?? {}).map(siteMean).filter((value): value is number => value !== null)
  fat.add('Somatório das dobras', folds.length ? round(folds.reduce((sum, value) => sum + value, 0), 2) : null, 'mm')

  const arm = rows()
  const armSize = site('armRelaxedR') ?? site('armRelaxedL')
  const triceps = siteMean(data?.skinfolds.triceps)
  arm.add('Braço', armSize, 'cm')
  arm.add('Prega tricipital', triceps, 'mm')
  arm.add('Circunferência muscular do braço', armMuscle(armSize, triceps), 'cm')

  const risk = rows()
  const waist = site('waist')
  const hip = site('hip')
  risk.add('Cintura', waist, 'cm', waist && sex ? waistStatus(waist, sex) : undefined)
  risk.add('Abdômen', site('abdomen'), 'cm')
  risk.add('Quadril', hip, 'cm')
  const whr = ratio(waist, hip)
  risk.add('Relação cintura/quadril', whr, '', whr && sex ? whrStatus(whr, sex) : undefined)
  const cone = conicity(waist, weight, height)
  risk.add('Índice de conicidade', cone, '', cone && sex ? conicityStatus(cone, sex) : undefined)

  return [
    { title: 'Peso e estatura', rows: body.list },
    { title: 'Composição corporal', rows: fat.list },
    { title: 'Braço', rows: arm.list },
    { title: 'Risco cardiovascular', rows: risk.list },
  ].filter((group) => group.rows.length > 0)
}
