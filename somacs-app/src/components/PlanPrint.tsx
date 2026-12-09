import { DISCLAIMER, formatDate, formatNumber, totalsForFoods } from '../storage'
import type { Patient, PlanDraft, PlanVersion } from '../types'

interface Props { patient: Patient | undefined; plan: PlanDraft | PlanVersion | null }

export function PlanPrint({ patient, plan }: Props) {
  if (!patient || !plan) return null
  const savedAt = 'savedAt' in plan ? plan.savedAt : new Date().toISOString()
  const versionLabel = 'versionNumber' in plan ? `Versão ${plan.versionNumber}` : 'Rascunho'
  const total = totalsForFoods(plan.meals.flatMap((meal) => meal.foods))
  return <article className="print-page">
    <header className="print-header"><strong>BozzFit</strong><span>PLANO ALIMENTAR</span></header>
    <div className="print-title"><p>{patient.name} · {versionLabel} · {formatDate(savedAt)}</p><h1>{plan.name || 'Plano alimentar'}</h1></div>
    <section className="print-daily-total"><h2>Totais registrados no dia</h2><p>{nutrientLine(total)}</p>{plan.proteinTarget && <p>Meta de proteína: {plan.proteinTarget} g</p>}</section>
    {plan.observations && <section className="print-observations"><h2>Observações do plano</h2><p>{plan.observations}</p></section>}
    {plan.meals.length === 0 ? <p>Nenhuma refeição adicionada.</p> : <div className="print-meals">{[...plan.meals].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99')).map((meal) => {
      const mealTotal = totalsForFoods(meal.foods)
      return <section className="print-meal" key={meal.id}><div className="print-meal-title"><h2>{meal.name || 'Refeição'}</h2>{meal.time && <time>{meal.time}</time>}</div>
        {meal.foods.length === 0 ? <p>Nenhum alimento cadastrado.</p> : <ul>{meal.foods.map((food) => <li key={food.id}><div><strong>{food.name || 'Alimento'}</strong>{food.quantity && <span> — {food.quantity} {food.unit}</span>}</div>{food.substitutions && <p>Trocas equivalentes: {food.substitutions}</p>}{[food.calories, food.protein, food.carbohydrates, food.fat].some(Boolean) && <small>{food.calories && `${food.calories} kcal`}{food.calories && food.protein && ' · '}{food.protein && `${food.protein} g proteína`}{food.carbohydrates && ` · ${food.carbohydrates} g carboidrato`}{food.fat && ` · ${food.fat} g gordura`}</small>}</li>)}</ul>}
        {mealTotal.hasValues && <p className="print-meal-total">Total da refeição: {nutrientLine(mealTotal)}</p>}
      </section>
    })}</div>}
    <footer className="print-disclaimer">{DISCLAIMER}</footer>
  </article>
}

function nutrientLine(total: ReturnType<typeof totalsForFoods>) {
  if (!total.hasValues) return 'Totais nutricionais não informados.'
  return [
    total.availability.calories && `${formatNumber(total.calories)} kcal`,
    total.availability.protein && `${formatNumber(total.protein)} g proteína`,
    total.availability.carbohydrates && `${formatNumber(total.carbohydrates)} g carboidrato`,
    total.availability.fat && `${formatNumber(total.fat)} g gordura`,
  ].filter(Boolean).join(' · ')
}
