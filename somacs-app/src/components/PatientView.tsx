import { DISCLAIMER, formatDate, formatNumber, latestVersions, totalsForFoods } from '../storage'
import type { Patient, PlanVersion } from '../types'
import { productName } from '../branding'

interface Props { patient: Patient; versions: PlanVersion[]; onReturn: () => void; onPrint: () => void; isPortal?: boolean }

export function PatientView({ patient, versions, onReturn, onPrint, isPortal = false }: Props) {
  const plan = latestVersions(versions, patient.id)[0]
  if (!plan) return <main className="patient-view patient-empty-view">
    <div className="patient-view-top"><span className="patient-view-brand">{productName}</span><span className="patient-view-label">MODO PACIENTE</span></div>
    <section className="patient-empty"><span className="patient-empty-symbol">—</span><p className="eyebrow">{patient.name}</p><h1>Nenhum plano<br />salvo ainda.</h1><p>Os planos aparecerão aqui depois que uma versão for salva no modo profissional.</p>{!isPortal && <button className="button button-primary" onClick={onReturn}>Voltar ao modo profissional</button>}</section>
    <p className="patient-disclaimer">{DISCLAIMER}</p>
  </main>

  const sortedMeals = [...plan.meals].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))
  const total = totalsForFoods(sortedMeals.flatMap((meal) => meal.foods))
  return <main className="patient-view">
    <div className="patient-view-top"><span className="patient-view-brand">{productName}</span><span className="patient-view-label">PLANO ALIMENTAR</span></div>
    <header className="patient-plan-header"><p className="eyebrow">{patient.name}</p><h1>{plan.name}</h1><p className="patient-plan-date">Versão {plan.versionNumber} · {formatDate(plan.savedAt)}</p>{plan.observations && <p className="patient-observations">{plan.observations}</p>}</header>
    <section className="patient-day-summary" aria-label="Totais do plano"><p className="eyebrow">RESUMO DO DIA</p><div className="patient-totals"><PatientNutrient label="Calorias" value={total.calories} unit="kcal" present={total.availability.calories} /><PatientNutrient label="Proteína" value={total.protein} unit="g" present={total.availability.protein} /><PatientNutrient label="Carboidrato" value={total.carbohydrates} unit="g" present={total.availability.carbohydrates} /><PatientNutrient label="Gordura" value={total.fat} unit="g" present={total.availability.fat} /></div>{plan.proteinTarget && <p className="protein-target">Meta de proteína registrada: {plan.proteinTarget} g</p>}</section>
    {sortedMeals.length === 0 ? <div className="patient-no-meals">Este plano ainda não tem refeições cadastradas.</div> : <section className="patient-meals">{sortedMeals.map((meal, index) => {
      const mealTotal = totalsForFoods(meal.foods)
      return <article className="patient-meal" key={meal.id}>
        <div className="patient-meal-heading"><span className="patient-meal-index">{String(index + 1).padStart(2, '0')}</span><div><h2>{meal.name || 'Refeição'}</h2>{meal.time && <time>{meal.time}</time>}</div></div>
        {meal.foods.length === 0 ? <p className="patient-no-foods">Nenhum alimento nesta refeição.</p> : <ul>{meal.foods.map((food) => <li key={food.id}><div className="patient-food-main"><strong>{food.name || 'Alimento'}</strong>{food.quantity && <span>{food.quantity} {food.unit}</span>}</div>{food.substitutions && <p className="patient-substitutions">Trocas equivalentes: {food.substitutions}</p>}{[food.calories, food.protein, food.carbohydrates, food.fat].some(Boolean) && <p className="patient-food-nutrients">{food.calories && `${food.calories} kcal`}{food.calories && food.protein && ' · '}{food.protein && `${food.protein} g proteína`}{food.carbohydrates && ` · ${food.carbohydrates} g carboidrato`}{food.fat && ` · ${food.fat} g gordura`}</p>}</li>)}</ul>}
        {mealTotal.hasValues && <div className="patient-meal-total">Total da refeição <strong>{patientTotalLine(mealTotal)}</strong></div>}
      </article>
    })}</section>}
    <div className="patient-controls">{!isPortal && <button className="button button-secondary" onClick={onReturn}>Voltar ao modo profissional</button>}<button className="button button-primary" onClick={onPrint}>Salvar como PDF</button></div>
    <p className="patient-disclaimer">{DISCLAIMER}</p>
  </main>
}

function PatientNutrient({ label, value, unit, present }: { label: string; value: number; unit: string; present: boolean }) {
  return <div><span>{label}</span><strong>{present ? formatNumber(value) : '—'} <small>{unit}</small></strong></div>
}

function patientTotalLine(total: ReturnType<typeof totalsForFoods>) {
  return [
    total.availability.calories && `${formatNumber(total.calories)} kcal`,
    total.availability.protein && `${formatNumber(total.protein)} g proteína`,
    total.availability.carbohydrates && `${formatNumber(total.carbohydrates)} g carboidrato`,
    total.availability.fat && `${formatNumber(total.fat)} g gordura`,
  ].filter(Boolean).join(' · ')
}
