import { test } from 'node:test'
import assert from 'node:assert/strict'
import { consumed, total } from '../src/foodNutrients.ts'
import { cell, importSql, parseTaco, preparationState } from '../tools/taco.ts'

// Linhas inventadas, no formato da planilha.
const composition = [
  { A: 'Cereais e derivados' },
  { A: 'Número do' },
  { A: '1', B: 'Item de teste, cozido', D: '100.123456', F: 'Tr', G: '0', I: '-0.02', J: 'NA', R: '*' },
  { A: 'Legenda' },
]

test('traço, não analisado e vazio nunca viram zero', () => {
  assert.deepEqual(cell('Tr'), { value: null, trace: true })
  for (const text of ['NA', '*', ' ', undefined]) assert.deepEqual(cell(text), { value: null, trace: false })
  assert.deepEqual(cell('0'), { value: 0, trace: false })
  assert.deepEqual(cell(',0,02'), { value: null, trace: false, invalid: ',0,02' })
})

test('lê o alimento, a categoria e o preparo', () => {
  const [food, ...rest] = parseTaco(composition, [{ A: '1', C: '0.3', X: 'Tr' }])
  assert.equal(rest.length, 0)
  assert.equal(food.category, 'Cereais e derivados')
  assert.equal(food.preparation_state, 'cozido')
  assert.equal(food.energy_kcal, 100.1235)
  assert.equal(food.fat_g, 0)
  assert.equal(food.carbs_g, 0)
  assert.equal(food.protein_g, null)
  assert.equal(food.fiber_g, null)
  assert.equal(food.sodium_mg, null)
  assert.equal(food.trans_fat_g, null)
  assert.deepEqual(food.trace_fields, ['protein_g', 'trans_fat_g'])
})

test('cru e preparado continuam diferentes', () => {
  assert.equal(preparationState('Arroz, tipo 1, cru'), 'cru')
  assert.equal(preparationState('Arroz, tipo 1, cozido'), 'cozido')
  assert.equal(preparationState('Leite, de vaca, integral'), '')
})

test('o SQL atualiza pela fonte e código, sem duplicar', () => {
  const sql = importSql(parseTaco(composition, []), 'teste.xlsx')
  assert.match(sql, /on conflict \(source, source_id, owner_id\) do update/)
  assert.match(sql, /is distinct from/)
})

test('cálculo proporcional e total com valor ausente', () => {
  assert.equal(consumed(150, 20), 30)
  assert.equal(consumed(0, 20), 0)
  assert.equal(consumed(100, null), null)
  assert.equal(consumed(-1, 20), null)
  assert.deepEqual(total([10, null, 5]), { value: 15, missing: 1 })
  assert.deepEqual(total([null]), { value: null, missing: 1 })
})
