import { DISCLAIMER, formatDate, formatNumber, latestVersions, totalsForFoods } from '../storage'
import type { Patient, PlanVersion } from '../types'
import { amountLabel, sortMeals } from '../macros'
import { MacroLegend, Plate } from './Plate'

interface Props { patient: Patient; versions: PlanVersion[]; onPrint: () => void }

export function PatientView({ patient, versions, onPrint }: Props) {
  const plan = latestVersions(versions, patient.id)[0]
  if (!plan) return <div className="stack"><div className="empty-panel"><h2>Nenhum plano salvo ainda</h2><p>A dieta de {patient.name} aparece aqui depois que uma versão for salva no consultório.</p></div><p className="fine-print">{DISCLAIMER}</p></div>

  const meals = sortMeals(plan.meals)
  const total = totalsForFoods(meals.flatMap((meal) => meal.foods))
  return <div className="patient-view stack">
    <section className="tablecloth">
      <Plate totals={total} />
      <div className="tablecloth-copy"><h2>{plan.name}</h2><p>{patient.name}, versão {plan.versionNumber} de {formatDate(plan.savedAt)}.</p><MacroLegend totals={total} />{plan.proteinTarget && <p>Meta de proteína registrada: <strong>{plan.proteinTarget} g</strong></p>}<div className="actions"><button className="button button-dark" onClick={onPrint}>Salvar como PDF</button></div></div>
    </section>
    {plan.observations && <section className="patient-observations"><h2>Observações</h2><p>{plan.observations}</p></section>}
    {meals.length === 0 ? <div className="empty-panel"><p>Este plano ainda não tem refeições cadastradas.</p></div> : <section className="patient-meals">{meals.map((meal) => {
      const mealTotal = totalsForFoods(meal.foods)
      return <article className="patient-meal" key={meal.id}>
        <time>{meal.time || 'Livre'}</time>
        <div><h2>{meal.name || 'Refeição'}</h2>
          {meal.foods.length === 0 ? <p>Nenhum alimento nesta refeição.</p> : <ul>{meal.foods.map((food) => <li key={food.id}>
            <div className="patient-food-main"><strong>{food.name || 'Alimento'}</strong>{food.quantity && <span>{amountLabel(food.quantity, food.unit)}</span>}</div>
            {food.substitutions && <p className="patient-substitutions">Pode trocar por: {food.substitutions}</p>}
            {[food.calories, food.protein, food.carbohydrates, food.fat].some(Boolean) && <p>{[food.calories && `${food.calories.replace('.', ',')} kcal`, food.protein && `${food.protein.replace('.', ',')} g proteína`, food.carbohydrates && `${food.carbohydrates.replace('.', ',')} g carboidrato`, food.fat && `${food.fat.replace('.', ',')} g gordura`].filter(Boolean).join(', ')}</p>}
          </li>)}</ul>}
          {mealTotal.hasValues && <p className="patient-meal-total">Total: {totalLine(mealTotal)}</p>}
        </div>
      </article>
    })}</section>}
    <p className="fine-print">{DISCLAIMER}</p>
  </div>
}

function totalLine(total: ReturnType<typeof totalsForFoods>) {
  return [
    total.availability.calories && `${formatNumber(total.calories)} kcal`,
    total.availability.protein && `${formatNumber(total.protein)} g proteína`,
    total.availability.carbohydrates && `${formatNumber(total.carbohydrates)} g carboidrato`,
    total.availability.fat && `${formatNumber(total.fat)} g gordura`,
  ].filter(Boolean).join(', ')
}
