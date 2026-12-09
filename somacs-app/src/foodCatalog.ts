import { tacoFoods } from './tacoFoods'
import type { FoodUnit } from './types'

/** Nutrient values per 100 g, from TACO 4th edition (NEPA/Unicamp, 2011). */
export interface CatalogFood {
  id: string
  name: string
  calories: number
  protein: number
  carbohydrates: number
  fat: number
  portions: Partial<Record<FoodUnit, number>>
  aliases?: string[]
}

// Household weights are practical approximations for entry convenience. Weighed grams are preferred.
const commonFoods: CatalogFood[] = [
  { id: 'rice-white-cooked', name: 'Arroz tipo 1 cozido', calories: 128, protein: 2.5, carbohydrates: 28.1, fat: 0.2, portions: { 'colher de sopa': 20, 'colher de servir': 55, escumadeira: 85, porção: 100 } },
  { id: 'beans-carioca-cooked', name: 'Feijão carioca cozido', calories: 76, protein: 4.8, carbohydrates: 13.6, fat: 0.5, portions: { concha: 80, 'colher de sopa': 17, porção: 100 } },
  { id: 'chicken-breast-grilled', name: 'Frango, peito sem pele, grelhado', calories: 159, protein: 32, carbohydrates: 0, fat: 2.5, portions: { porção: 100 } },
  { id: 'egg-boiled', name: 'Ovo inteiro cozido', aliases: ['ovo', 'ovos', 'ovo cozido', 'ovos cozidos', 'ovo de galinha cozido', 'ovo inteiro cozido/10minutos'], calories: 146, protein: 13.3, carbohydrates: 0.6, fat: 9.5, portions: { unidade: 50, porção: 100 } },
  { id: 'banana-prata-raw', name: 'Banana prata crua', calories: 98, protein: 1.3, carbohydrates: 26, fat: 0.1, portions: { unidade: 75, porção: 100 } },
  { id: 'apple-raw', name: 'Maçã com casca crua', calories: 56, protein: 0.3, carbohydrates: 15.2, fat: 0, portions: { unidade: 130, porção: 100 } },
  { id: 'oats-raw', name: 'Aveia em flocos crua', calories: 394, protein: 13.9, carbohydrates: 66.6, fat: 8.5, portions: { 'colher de sopa': 15, 'colher de chá': 4, porção: 100 } },
  { id: 'milk-whole', name: 'Leite de vaca integral', calories: 61, protein: 2.9, carbohydrates: 4.3, fat: 3, portions: { ml: 1, copo: 240, porção: 100 } },
  { id: 'sweet-potato-cooked', name: 'Batata-doce cozida', calories: 77, protein: 0.6, carbohydrates: 18.4, fat: 0.1, portions: { unidade: 100, porção: 100 } },
  { id: 'bread-french', name: 'Pão francês', calories: 300, protein: 8, carbohydrates: 58.6, fat: 3.1, portions: { unidade: 50, porção: 100 } },
]

/** Os mais usados têm medidas caseiras; os demais da TACO são calculados em gramas. */
export const foodCatalog: CatalogFood[] = [
  ...commonFoods,
  ...tacoFoods.map(([number, name, calories, protein, carbohydrates, fat]) => ({ id: `taco-${number}`, name, calories, protein, carbohydrates, fat, portions: { porção: 100 } })),
].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

export const foodUnits: FoodUnit[] = ['g', 'ml', 'unidade', 'colher de sopa', 'colher de chá', 'colher de servir', 'xícara', 'fatia', 'concha', 'escumadeira', 'copo', 'porção']

export function foodFromName(name: string) {
  const normalized = normalize(name)
  if (normalized.length < 3) return undefined
  return foodCatalog.find((item) => [item.name, ...(item.aliases ?? [])].some((candidate) => normalize(candidate) === normalized))
}

/** Todas as palavras digitadas precisam aparecer, em qualquer ordem, sem ligar para acento ou vírgula. */
export function searchFoods(query: string) {
  const words = normalize(query).split(' ').filter(Boolean)
  return foodCatalog.filter((item) => {
    const text = normalize([item.name, ...(item.aliases ?? [])].join(' '))
    return words.every((word) => text.includes(word))
  })
}

function normalize(value: string) {
  return value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').trim().replace(/\s+/g, ' ')
}

export function nutrientsFor(food: CatalogFood, quantity: string, unit: FoodUnit) {
  const amount = Number(quantity.replace(',', '.'))
  const grams = unit === 'g' ? amount : food.portions[unit] ? amount * food.portions[unit]! : NaN
  if (!Number.isFinite(grams) || grams < 0) return null
  const ratio = grams / 100
  const value = (n: number) => String(Math.round(n * ratio * 10) / 10)
  return { calories: value(food.calories), protein: value(food.protein), carbohydrates: value(food.carbohydrates), fat: value(food.fat) }
}
