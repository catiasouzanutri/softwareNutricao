export type FoodUnit = 'g' | 'ml' | 'unidade' | 'colher' | 'colher de sopa' | 'colher de chá' | 'colher de servir' | 'xícara' | 'fatia' | 'concha' | 'escumadeira' | 'copo' | 'porção'

export type PatientTextField = 'name' | 'birthDate' | 'phone' | 'email' | 'sex' | 'occupation' | 'goal' | 'activityRoutine' | 'healthHistory' | 'medications' | 'supplements' | 'allergies' | 'intolerances' | 'foodPreferences' | 'restrictions' | 'clinicalNotes'

export interface Patient extends Record<PatientTextField, string> {
  id: string
  /** Vazio enquanto a ficha está ativa. */
  archivedAt: string
}

export interface Consultation { id: string; patientId: string; date: string; kind: string; notes: string; conduct: string; nextDate: string }
export interface DiaryEntry { id: string; patientId: string; date: string; time: string; meal: string; description: string; notes: string }
export interface PatientGoal { id: string; patientId: string; date: string; title: string; details: string; dueDate: string; status: 'open' | 'done' | 'dropped'; closedOn: string }
export interface PatientDocument { id: string; patientId: string; date: string; title: string; kind: string; fileName: string; mimeType: string; size: number }
export type LegalBasis = 'consent' | 'health_care' | 'legal_obligation' | 'contract_rights' | 'vital_interest'
export interface PrivacyRecord { id: string; patientId: string; date: string; purpose: string; legalBasis: LegalBasis; grantedBy: string; channel: string; noticeVersion: string; notes: string; revokedAt: string; revokedReason: string }
/** Trilha da ficha. `detail` guarda nomes de campos, nunca o conteúdo clínico. */
export interface PatientEvent { id: string; patientId: string; at: string; type: string; detail: string }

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
  consultations: Consultation[]
  diaryEntries: DiaryEntry[]
  goals: PatientGoal[]
  documents: PatientDocument[]
  privacyRecords: PrivacyRecord[]
  patientEvents: PatientEvent[]
}

export interface TrainingEntry { id: string; patientId: string; date: string; exercise: string; sets: string; reps: string; load: string; difficulty: string; notes: string }
/** `assessment` guarda a avaliação completa. Os campos soltos continuam para registros antigos e telas simples. */
export interface MeasurementEntry { id: string; patientId: string; date: string; weight: string; waist: string; hip: string; chest: string; arm: string; thigh: string; notes: string; assessment?: Assessment }

/** Resultado calculado no dia, guardado junto para o histórico não mudar se uma equação for revista. */
export interface BodyComposition { protocolId: string; protocolName: string; sex: 'female' | 'male'; age: number; skinfoldSum: number; density: number; bodyFat: number; fatMass: number | null; leanMass: number | null }
export interface Assessment {
  professional: string
  equipment: string
  height: string
  usualWeight: string
  targetWeight: string
  kneeHeight?: string
  bioimpedance?: string
  circumferences: Record<string, string>
  custom: { label: string; value: string; unit: string }[]
  protocolId: string
  /** Até três aferições, em mm, por ponto anatômico. */
  skinfolds: Record<string, string[]>
  composition: BodyComposition | null
}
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
