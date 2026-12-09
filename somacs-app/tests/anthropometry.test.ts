import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ageOn, bmi, composition, heightInCm, siteMean } from '../src/anthropometry/calculations.ts'
import { protocols } from '../src/anthropometry/protocols.ts'

const near = (actual: number, expected: number, tolerance = 0.05) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`)
const folds = (sites: string[], value: string) => Object.fromEntries(sites.map((site) => [site, [value, value]]))
const run = (protocolId: string, sex: 'male' | 'female', age: number, each: string) => {
  const protocol = protocols.find((item) => item.id === protocolId)!
  const result = composition({ protocolId, sex, age, weight: 80, skinfolds: folds(protocol.sites(sex), each) })
  assert.ok(result.ok, result.ok ? '' : result.reason)
  return result.value
}

test('IMC, altura em metros ou cm e idade na data', () => {
  assert.equal(bmi(70, 175), 22.9)
  assert.equal(heightInCm('1,75'), 175)
  assert.equal(heightInCm('175'), 175)
  assert.equal(ageOn('1990-06-15', '2026-06-14'), 35)
  assert.equal(ageOn('1990-06-15', '2026-06-15'), 36)
})

test('média exige duas aferições e usa a terceira quando existe', () => {
  assert.equal(siteMean(['10', '']), null)
  assert.equal(siteMean(['10', '12']), 11)
  assert.equal(siteMean(['10', '12', '14']), 12)
})

test('Jackson & Pollock 3 dobras', () => {
  // homem, 30 anos, soma 60: D = 1,10938 - 0,049602 + 0,00576 - 0,007722
  near(run('jp3', 'male', 30, '20').density, 1.05782, 0.00001)
  near(run('jp3', 'male', 30, '20').bodyFat, 17.9)
  // mulher, 30 anos, soma 60: D = 1,0994921 - 0,059574 + 0,00828 - 0,004176
  near(run('jp3', 'female', 30, '20').density, 1.04402, 0.00001)
  near(run('jp3', 'female', 30, '20').bodyFat, 24.1)
})

test('Jackson & Pollock 7 dobras', () => {
  // soma 105
  near(run('jp7', 'male', 30, '15').density, 1.06374, 0.00001)
  near(run('jp7', 'female', 30, '15').density, 1.05, 0.0001)
})

test('Durnin & Womersley 4 dobras usa a faixa de idade', () => {
  // soma 40
  near(run('dw4', 'male', 25, '10').density, 1.06185, 0.00001)
  near(run('dw4', 'male', 25, '10').bodyFat, 16.2)
  near(run('dw4', 'female', 55, '10').density, 1.03057, 0.00001)
})

test('massa gorda e massa livre somam o peso', () => {
  const value = run('jp3', 'male', 30, '20')
  near(value.fatMass! + value.leanMass!, 80, 0.11)
})

test('recusa idade fora da faixa, sexo ausente e ponto incompleto', () => {
  const skinfolds = folds(['chest', 'abdominal', 'thigh'], '20')
  assert.equal(composition({ protocolId: 'jp3', sex: 'male', age: 62, weight: 80, skinfolds }).ok, false)
  assert.equal(composition({ protocolId: 'jp3', sex: '', age: 30, weight: 80, skinfolds }).ok, false)
  assert.equal(composition({ protocolId: 'jp3', sex: 'female', age: 30, weight: 80, skinfolds }).ok, false)
})
