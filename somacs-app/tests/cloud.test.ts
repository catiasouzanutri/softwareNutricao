import { tokenFrom } from '../src/cloud/patientLink.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { syncStep } from '../src/cloud/syncPlan.ts'

const meta = (version: number, dirty = false) => ({ userId: 'u', version, dirty })

test('primeira vez envia os dados do aparelho para a nuvem', () => {
  assert.equal(syncStep(null, 'u', null, true), 'push')
})
test('aparelho novo e vazio recebe os dados da nuvem', () => {
  assert.equal(syncStep(null, 'u', 3, false), 'pull')
})
test('nunca troca dados sem perguntar quando os dois lados têm mudanças', () => {
  assert.equal(syncStep(null, 'u', 3, true), 'ask')
  assert.equal(syncStep(meta(2, true), 'u', 3, true), 'ask')
})
test('nuvem vazia recebe os dados do aparelho sem perguntar', () => {
  assert.equal(syncStep(null, 'u', 1, true, false), 'push')
})
test('quem está atrasado só recebe, quem tem pendência só envia', () => {
  assert.equal(syncStep(meta(2), 'u', 3, true), 'pull')
  assert.equal(syncStep(meta(3, true), 'u', 3, true), 'push')
  assert.equal(syncStep(meta(3), 'u', 3, true), 'keep')
})

test('acha o código do paciente no link colado', () => {
  const id = 'dfe9f71e-b618-4d3e-a76a-044496b530a3'
  assert.equal(tokenFrom(`Olá! https://x.app/paciente.html#p=${id} abraço`), id)
  assert.equal(tokenFrom(`https://x.app/#p=${id}`), id)
  assert.equal(tokenFrom('https://x.app/'), null)
})
