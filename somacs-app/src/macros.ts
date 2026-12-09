import { emptyDraft, makeId } from './storage'
import { foodCatalog, nutrientsFor } from './foodCatalog'
import type { Food, FoodUnit, Meal, NutrientTotals, PlanDraft } from './types'

export type MacroKey = 'protein' | 'carbohydrates' | 'fat'

/** kcal por grama, usados só para dividir o prato. A caloria exibida é sempre a registrada. */
export const macros: { key: MacroKey; label: string; color: string; kcalPerGram: number }[] = [
  { key: 'protein', label: 'Proteína', color: 'var(--protein)', kcalPerGram: 4 },
  { key: 'carbohydrates', label: 'Carboidrato', color: 'var(--carb)', kcalPerGram: 4 },
  { key: 'fat', label: 'Gordura', color: 'var(--fat)', kcalPerGram: 9 },
]

export function macroShares(totals: NutrientTotals) {
  const energy = macros.map((macro) => totals[macro.key] * macro.kcalPerGram)
  const sum = energy.reduce((total, value) => total + value, 0)
  const shares = energy.map((value) => sum ? value / sum : 0)
  // Arredonda de modo que os percentuais exibidos sempre somem 100.
  const percents = shares.map((share) => Math.floor(share * 100))
  const missing = sum ? 100 - percents.reduce((total, value) => total + value, 0) : 0
  shares.map((share, index) => ({ index, rest: share * 100 - percents[index] })).sort((a, b) => b.rest - a.rest).slice(0, missing).forEach(({ index }) => { percents[index] += 1 })
  return macros.map((macro, index) => ({ ...macro, grams: totals[macro.key], share: shares[index], percent: percents[index] }))
}

export function sortMeals(meals: Meal[]) {
  return [...meals].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))
}

function catalogFood(id: string, quantity: string, unit: FoodUnit, substitutions = ''): Food {
  const item = foodCatalog.find((food) => food.id === id)!
  const nutrients = nutrientsFor(item, quantity, unit) ?? { calories: '', protein: '', carbohydrates: '', fat: '' }
  return { id: makeId(), name: item.name, catalogId: item.id, quantity, unit, substitutions, ...nutrients }
}

/** Rascunho fictício para conhecer o editor. Não é orientação nutricional. */
export function exampleDraft(patientId: string): PlanDraft {
  const meal = (name: string, time: string, foods: Food[]): Meal => ({ id: makeId(), name, time, foods })
  return {
    ...emptyDraft(patientId),
    name: 'Plano de exemplo',
    observations: 'Exemplo fictício para testar o app. Não é uma orientação nutricional.',
    meals: [
      meal('Café da manhã', '07:30', [catalogFood('bread-french', '1', 'unidade'), catalogFood('egg-boiled', '2', 'unidade'), catalogFood('milk-whole', '1', 'copo')]),
      meal('Almoço', '12:30', [catalogFood('rice-white-cooked', '2', 'escumadeira', 'Batata-doce cozida, 2 unidades'), catalogFood('beans-carioca-cooked', '1', 'concha'), catalogFood('chicken-breast-grilled', '120', 'g')]),
      meal('Lanche', '16:00', [catalogFood('banana-prata-raw', '1', 'unidade', 'Maçã, 1 unidade'), catalogFood('oats-raw', '2', 'colher de sopa')]),
      meal('Jantar', '20:00', [catalogFood('sweet-potato-cooked', '2', 'unidade'), catalogFood('chicken-breast-grilled', '100', 'g')]),
    ],
  }
}

/** "2" + "colher de sopa" vira "2 colheres de sopa". */
export function amountLabel(quantity: string, unit: FoodUnit) {
  const amount = quantity.replace('.', ',')
  if (unit === 'g' || unit === 'ml' || !(Number(quantity.replace(',', '.')) >= 2)) return `${amount} ${unit}`
  const [first, ...rest] = unit.split(' ')
  const plural = first === 'porção' ? 'porções' : first === 'colher' ? 'colheres' : `${first}s`
  return [amount, plural, ...rest].join(' ')
}
