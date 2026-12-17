import type { BodyComposition } from '../types'
import { findProtocol, skinfoldSites, type Sex } from './protocols.ts'

/** Aceita vírgula ou ponto. Vazio, zero ou texto viram null. */
export function parseNumber(value: string | undefined) {
  const parsed = Number((value ?? '').trim().replace(',', '.'))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}
const round = (value: number, places = 1) => Math.round(value * 10 ** places) / 10 ** places

/** Altura em cm. Quem digita em metros (1,65) também é entendido. */
export function heightInCm(value: string) {
  const height = parseNumber(value)
  return height === null ? null : height < 3 ? height * 100 : height
}
export function bmi(weight: number | null, heightCm: number | null) {
  return weight && heightCm ? round(weight / (heightCm / 100) ** 2) : null
}
export function ratio(top: number | null, bottom: number | null) {
  return top && bottom ? round(top / bottom, 2) : null
}
export function ageOn(birthDate: string, date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const age = Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (date.slice(5) < birthDate.slice(5) ? 1 : 0)
  return age >= 0 ? age : null
}
/** Média das aferições de um ponto. Uma já vale; o ideal são duas ou três. */
export function siteMean(readings: string[] | undefined) {
  const values = (readings ?? []).map(parseNumber).filter((value): value is number => value !== null)
  return values.length >= 1 ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

export type CompositionResult = { ok: true; value: BodyComposition } | { ok: false; reason: string }

export function composition(input: { protocolId: string; sex: string; age: number | null; weight: number | null; skinfolds: Record<string, string[]> }): CompositionResult {
  const protocol = findProtocol(input.protocolId)
  if (!protocol) return { ok: false, reason: 'Escolha um protocolo.' }
  if (input.sex !== 'female' && input.sex !== 'male') return { ok: false, reason: 'Preencha o sexo no cadastro da pessoa para calcular.' }
  const sex: Sex = input.sex
  if (input.age === null) return { ok: false, reason: 'Preencha a data de nascimento no cadastro para calcular.' }
  const [min, max] = protocol.ages[sex]
  if (input.age < min || input.age > max) return { ok: false, reason: `${protocol.name} vale de ${min} a ${max} anos para o sexo ${sex === 'male' ? 'masculino' : 'feminino'}. A pessoa tem ${input.age}.` }
  const sites = protocol.sites(sex)
  const means = sites.map((site) => siteMean(input.skinfolds[site]))
  const missing = sites.filter((_, index) => means[index] === null)
  if (missing.length) return { ok: false, reason: `Falta medir: ${missing.map((site) => skinfoldSites[site].label).join(', ')}.` }
  const sum = means.reduce<number>((total, mean) => total + (mean ?? 0), 0)
  const density = protocol.density(sum, input.age, sex)
  const bodyFat = 495 / density - 450
  if (!Number.isFinite(bodyFat) || bodyFat < 2 || bodyFat > 70) return { ok: false, reason: 'O resultado ficou fora do que é possível. Confira os valores das dobras.' }
  const fatMass = input.weight ? input.weight * bodyFat / 100 : null
  return { ok: true, value: {
    protocolId: protocol.id, protocolName: protocol.name, sex, age: input.age, skinfoldSum: round(sum), density: round(density, 5), bodyFat: round(bodyFat),
    fatMass: fatMass === null ? null : round(fatMass), leanMass: fatMass === null ? null : round(input.weight! - fatMass),
  } }
}
