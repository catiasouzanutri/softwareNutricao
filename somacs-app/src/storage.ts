import type { AppData, Food, Meal, NutrientTotals, Patient, PlanDraft, PlanVersion } from './types'

export const STORAGE_KEY = 'somacs-personal-v1'
export const DISCLAIMER = 'Plano elaborado por estudante, sem validade clínica até supervisão profissional.'

export function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function createDefaultData(): AppData {
  const patientId = makeId()
  return {
    patients: [{ id: patientId, name: 'Eu mesma', goal: '', restrictions: '', allergies: '' }],
    versions: [],
    draft: emptyDraft(patientId),
    selectedPatientId: patientId,
    trainingEntries: [], measurements: [], nutritionLogs: [], progressPhotos: [], trainingAdjustments: [], reports: [],
  }
}

export function emptyDraft(patientId: string): PlanDraft {
  return { seriesId: makeId(), patientId, name: '', proteinTarget: '', observations: '', meals: [] }
}

export function emptyFood(): Food {
  return { id: makeId(), name: '', quantity: '', unit: 'g', substitutions: '', calories: '', protein: '', carbohydrates: '', fat: '' }
}

export function emptyMeal(): Meal {
  return { id: makeId(), name: '', time: '', foods: [] }
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultData()
    const value: unknown = JSON.parse(raw)
    if (isAppData(value)) return normalizeData(value)
  } catch {
    // Um armazenamento inválido inicia uma base nova, sem bloquear o aplicativo.
  }
  return createDefaultData()
}

function normalizeData(value: AppData): AppData {
  return { ...value, trainingEntries: value.trainingEntries ?? [], measurements: value.measurements ?? [], nutritionLogs: value.nutritionLogs ?? [], progressPhotos: value.progressPhotos ?? [], trainingAdjustments: value.trainingAdjustments ?? [], reports: value.reports ?? [] }
}

export function isAppData(value: unknown): value is AppData {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<AppData>
  return Array.isArray(candidate.patients)
    && candidate.patients.every(isPatient)
    && Array.isArray(candidate.versions)
    && candidate.versions.every(isPlanVersion)
    && isPlanDraft(candidate.draft)
    && typeof candidate.selectedPatientId === 'string'
}

function isPatient(value: unknown): value is Patient {
  if (!value || typeof value !== 'object') return false
  const patient = value as Partial<Patient>
  return ['id', 'name', 'goal', 'restrictions', 'allergies'].every((key) => typeof patient[key as keyof Patient] === 'string')
}

function isFood(value: unknown): value is Food {
  if (!value || typeof value !== 'object') return false
  const food = value as Partial<Food>
  return ['id', 'name', 'quantity', 'unit', 'substitutions', 'calories', 'protein', 'carbohydrates', 'fat'].every((key) => typeof food[key as keyof Food] === 'string')
}

function isMeal(value: unknown): value is Meal {
  if (!value || typeof value !== 'object') return false
  const meal = value as Partial<Meal>
  return typeof meal.id === 'string' && typeof meal.name === 'string' && typeof meal.time === 'string'
    && Array.isArray(meal.foods) && meal.foods.every(isFood)
}

function isPlanDraft(value: unknown): value is PlanDraft {
  if (!value || typeof value !== 'object') return false
  const plan = value as Partial<PlanDraft>
  return typeof plan.seriesId === 'string' && typeof plan.patientId === 'string' && typeof plan.name === 'string'
    && typeof plan.proteinTarget === 'string' && typeof plan.observations === 'string'
    && Array.isArray(plan.meals) && plan.meals.every(isMeal)
}

function isPlanVersion(value: unknown): value is PlanVersion {
  if (!isPlanDraft(value)) return false
  const version = value as Partial<PlanVersion>
  return typeof version.id === 'string' && typeof version.versionNumber === 'number' && typeof version.savedAt === 'string'
}

export function parseBackup(text: string): AppData | null {
  try {
    const parsed: unknown = JSON.parse(text)
    if (isAppData(parsed)) return ensureSelfPatient(normalizeData(parsed))
    if (parsed && typeof parsed === 'object' && 'data' in parsed) {
      const wrapped = (parsed as { data: unknown }).data
      if (isAppData(wrapped)) return ensureSelfPatient(normalizeData(wrapped))
    }
  } catch {
    return null
  }
  return null
}

function ensureSelfPatient(data: AppData): AppData {
  const hasSelf = data.patients.some((patient) => patient.name.toLocaleLowerCase('pt-BR') === 'eu mesma')
  if (hasSelf) return data
  const patient = { id: makeId(), name: 'Eu mesma', goal: '', restrictions: '', allergies: '' }
  return { ...data, patients: [patient, ...data.patients] }
}

export function makeBackup(data: AppData) {
  return JSON.stringify({ app: 'SOMACS', formatVersion: 1, exportedAt: new Date().toISOString(), data }, null, 2)
}

function numeric(value: string) {
  if (!value.trim()) return 0
  const parsed = Number(value.replace(',', '.'))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

export function totalsForFoods(foods: Food[]): NutrientTotals {
  const totals = foods.reduce((sum, food) => ({
    calories: sum.calories + numeric(food.calories),
    protein: sum.protein + numeric(food.protein),
    carbohydrates: sum.carbohydrates + numeric(food.carbohydrates),
    fat: sum.fat + numeric(food.fat),
  }), { calories: 0, protein: 0, carbohydrates: 0, fat: 0 })
  const availability = {
    calories: foods.some((food) => food.calories.trim() !== ''),
    protein: foods.some((food) => food.protein.trim() !== ''),
    carbohydrates: foods.some((food) => food.carbohydrates.trim() !== ''),
    fat: foods.some((food) => food.fat.trim() !== ''),
  }
  return { ...totals, hasValues: Object.values(availability).some(Boolean), availability }
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value)
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(value))
}

export function latestVersions(versions: PlanVersion[], patientId: string) {
  return versions.filter((version) => version.patientId === patientId).sort((a, b) => b.savedAt.localeCompare(a.savedAt))
}
