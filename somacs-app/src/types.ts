export type FoodUnit = 'g' | 'ml' | 'unidade' | 'colher' | 'colher de sopa' | 'colher de chá' | 'colher de servir' | 'xícara' | 'fatia' | 'concha' | 'escumadeira' | 'copo' | 'porção'

export interface Patient {
  id: string
  name: string
  goal: string
  restrictions: string
  allergies: string
}

export interface Food {
  id: string
  name: string
  quantity: string
  unit: FoodUnit
  substitutions: string
  calories: string
  protein: string
  carbohydrates: string
  fat: string
  catalogId?: string
}

export interface Meal {
  id: string
  name: string
  time: string
  foods: Food[]
}

export interface PlanDraft {
  seriesId: string
  patientId: string
  name: string
  proteinTarget: string
  observations: string
  meals: Meal[]
}

export interface PlanVersion extends PlanDraft {
  id: string
  versionNumber: number
  savedAt: string
}

export interface AppData {
  patients: Patient[]
  versions: PlanVersion[]
  draft: PlanDraft
  selectedPatientId: string
  trainingEntries: TrainingEntry[]
  measurements: MeasurementEntry[]
  nutritionLogs: NutritionLog[]
  progressPhotos: ProgressPhoto[]
  trainingAdjustments: TrainingAdjustment[]
  reports: BiweeklyReport[]
}

export interface TrainingEntry { id: string; patientId: string; date: string; exercise: string; sets: string; reps: string; load: string; difficulty: string; notes: string }
export interface MeasurementEntry { id: string; patientId: string; date: string; weight: string; waist: string; hip: string; chest: string; arm: string; thigh: string; notes: string }
export interface NutritionLog { id: string; patientId: string; date: string; adherence: string; hunger: string; satiety: string; recovery: string; notes: string }
export interface ProgressPhoto { id: string; patientId: string; date: string; imageData: string }
export interface TrainingAdjustment { id: string; patientId: string; date: string; exercise: string; change: string; reason: string; result: string }
export interface BiweeklyReport { id: string; patientId: string; startDate: string; endDate: string; generatedAt: string; summary: string; attentionPoints: string[]; feedback: string }

export type MainScreen = 'patients' | 'editor' | 'history' | 'training' | 'progress' | 'review'
export type AppMode = 'nutrition' | 'patient'

export interface NutrientTotals {
  calories: number
  protein: number
  carbohydrates: number
  fat: number
  hasValues: boolean
  availability: {
    calories: boolean
    protein: boolean
    carbohydrates: boolean
    fat: boolean
  }
}
