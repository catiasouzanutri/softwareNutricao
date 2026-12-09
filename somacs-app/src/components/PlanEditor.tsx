import { Copy, Plus, Trash2 } from 'lucide-react'
import { DISCLAIMER, emptyFood, emptyMeal, formatNumber, makeId, totalsForFoods } from '../storage'
import type { Food, FoodUnit, Meal, Patient, PlanDraft } from '../types'
import { foodCatalog, foodFromName, foodUnits, nutrientsFor } from '../foodCatalog'
import { MacroLegend, Plate } from './Plate'

interface Props {
  patients: Patient[]
  draft: PlanDraft
  onChange: (draft: PlanDraft) => void
  onSave: () => void
  onNewPlan: () => void
  onPrint: () => void
  onSharePdf: () => void
}

const nutrientFields: { key: 'calories' | 'protein' | 'carbohydrates' | 'fat'; label: string; unit: string }[] = [
  { key: 'calories', label: 'Calorias', unit: 'kcal' },
  { key: 'protein', label: 'Proteína', unit: 'g' },
  { key: 'carbohydrates', label: 'Carboidrato', unit: 'g' },
  { key: 'fat', label: 'Gordura', unit: 'g' },
]

export function PlanEditor({ patients, draft, onChange, onSave, onNewPlan, onPrint, onSharePdf }: Props) {
  const update = (patch: Partial<PlanDraft>) => onChange({ ...draft, ...patch })
  const updateMeal = (mealId: string, patch: Partial<Meal>) => update({ meals: draft.meals.map((meal) => meal.id === mealId ? { ...meal, ...patch } : meal) })
  const updateFood = (mealId: string, foodId: string, patch: Partial<Food>) => update({ meals: draft.meals.map((meal) => meal.id === mealId ? { ...meal, foods: meal.foods.map((food) => food.id === foodId ? { ...food, ...patch } : food) } : meal) })
  function changeFoodName(mealId: string, food: Food, name: string) {
    const match = foodFromName(name)
    if (match) {
      const quantity = food.quantity || '100'
      const unit = food.unit === 'g' || match.portions[food.unit] ? food.unit : 'g'
      const nutrientValues = nutrientsFor(match, quantity, unit)
      updateFood(mealId, food.id, { name, catalogId: match.id, quantity, unit, ...(nutrientValues ?? {}) })
      return
    }
    const clearAutofill = food.catalogId ? { calories: '', protein: '', carbohydrates: '', fat: '' } : {}
    updateFood(mealId, food.id, { name, catalogId: undefined, ...clearAutofill })
  }
  function changeFoodAmount(mealId: string, food: Food, patch: Partial<Pick<Food, 'quantity' | 'unit'>>) {
    const next = { ...food, ...patch }
    const catalog = foodCatalog.find((item) => item.id === food.catalogId)
    const nutrients = catalog && next.quantity.trim() ? nutrientsFor(catalog, next.quantity, next.unit) : null
    updateFood(mealId, food.id, { ...patch, ...(catalog ? nutrients ?? { calories: '', protein: '', carbohydrates: '', fat: '' } : {}) })
  }
  const dayTotals = totalsForFoods(draft.meals.flatMap((meal) => meal.foods))

  function addMeal() { update({ meals: [...draft.meals, emptyMeal()] }) }
  function copyMeal(meal: Meal) {
    const copy = { ...meal, id: makeId(), name: meal.name ? `${meal.name} (cópia)` : 'Refeição (cópia)', foods: meal.foods.map((food) => ({ ...food, id: makeId() })) }
    update({ meals: [...draft.meals, copy] })
  }
  function addFood(mealId: string) { update({ meals: draft.meals.map((meal) => meal.id === mealId ? { ...meal, foods: [...meal.foods, emptyFood()] } : meal) }) }

  const target = Number(draft.proteinTarget.replace(',', '.'))
  const ready = Boolean(draft.name.trim() && draft.patientId)

  return <div className="plan-editor">
    <div className="stack">
      <section className="panel plan-basics">
        <label>Paciente<select value={draft.patientId} onChange={(event) => update({ patientId: event.target.value })}>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></label>
        <label>Nome do plano<input value={draft.name} onChange={(event) => update({ name: event.target.value })} placeholder="Ex.: Dieta de dezembro" /></label>
        <label>Proteína por dia, em g (opcional)<input type="number" min="0" step="0.1" value={draft.proteinTarget} onChange={(event) => update({ proteinTarget: event.target.value })} placeholder="Ex.: 100" /></label>
        <label className="wide-field">Observações (opcional)<textarea rows={2} value={draft.observations} onChange={(event) => update({ observations: event.target.value })} placeholder="Recados para o paciente" /></label>
      </section>

      <datalist id="somacs-food-catalog">{foodCatalog.map((item) => <option key={item.id} value={item.name} />)}</datalist>
      {draft.meals.length === 0 && <div className="empty-panel"><h2>Nenhuma refeição ainda</h2><p>Adicione a primeira e coloque os alimentos dentro dela. O prato vai se formando com as quantidades.</p></div>}
      {draft.meals.map((meal, index) => {
        const mealTotals = totalsForFoods(meal.foods)
        const mealLabel = meal.name || `refeição ${index + 1}`
        return <article className="meal-card" key={meal.id}>
          <header>
            <label>Horário<input type="time" aria-label={`Horário da refeição ${index + 1}`} value={meal.time} onInput={(event) => updateMeal(meal.id, { time: event.currentTarget.value })} /></label>
            <label>Refeição<input className="meal-name" value={meal.name} onChange={(event) => updateMeal(meal.id, { name: event.target.value })} placeholder="Ex.: Café da manhã" /></label>
            <div className="meal-actions"><button className="icon-action" aria-label={`Duplicar ${mealLabel}`} title="Duplicar refeição" onClick={() => copyMeal(meal)}><Copy size={18} /></button><button className="icon-action" aria-label={`Apagar ${mealLabel}`} title="Apagar refeição" onClick={() => update({ meals: draft.meals.filter((item) => item.id !== meal.id) })}><Trash2 size={18} /></button></div>
          </header>
          {meal.foods.map((food) => {
            const catalog = foodCatalog.find((item) => item.id === food.catalogId)
            const units = catalog ? ['g', ...Object.keys(catalog.portions)] as FoodUnit[] : foodUnits
            const foodLabel = food.name || 'alimento'
            return <div className="food-row" key={food.id}>
              <div className="food-main-fields">
                <label className="food-name-field">Alimento<input list="somacs-food-catalog" value={food.name} onChange={(event) => changeFoodName(meal.id, food, event.target.value)} placeholder="Digite ou escolha" /></label>
                <label>Quantidade<input type="number" min="0" step="0.1" value={food.quantity} onChange={(event) => changeFoodAmount(meal.id, food, { quantity: event.target.value })} placeholder="0" /></label>
                <label>Medida<select value={food.unit} onChange={(event) => changeFoodAmount(meal.id, food, { unit: event.target.value as FoodUnit })}>{units.map((unit) => <option key={unit}>{unit}</option>)}</select></label>
                <div className="meal-actions"><button className="icon-action" aria-label={`Duplicar ${foodLabel}`} title="Duplicar alimento" onClick={() => updateMeal(meal.id, { foods: [...meal.foods, { ...food, id: makeId() }] })}><Copy size={18} /></button><button className="icon-action" aria-label={`Apagar ${foodLabel}`} title="Apagar alimento" onClick={() => updateMeal(meal.id, { foods: meal.foods.filter((item) => item.id !== food.id) })}><Trash2 size={18} /></button></div>
              </div>
              <div className="nutrient-grid">{nutrientFields.map((field) => <label className={`nutrient-${field.key}`} key={field.key}>{field.label}, {field.unit}<input type="number" min="0" step="0.1" value={food[field.key]} onChange={(event) => updateFood(meal.id, food.id, { [field.key]: event.target.value, catalogId: undefined })} placeholder="—" /></label>)}</div>
              <div className="food-extra-fields">
                <label>Preencher macros pela tabela<select value={food.catalogId ?? ''} onChange={(event) => { const item = foodCatalog.find((entry) => entry.id === event.target.value); if (item) changeFoodName(meal.id, food, item.name) }}><option value="">Escolha um alimento</option>{foodCatalog.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label>Trocas equivalentes (opcional)<input value={food.substitutions} onChange={(event) => updateFood(meal.id, food.id, { substitutions: event.target.value })} placeholder="Ex.: batata-doce, 2 unidades" /></label>
              </div>
              {catalog && <p className="food-note">Macros calculados pela quantidade. Medidas caseiras são aproximadas.</p>}
            </div>
          })}
          <footer><button className="button button-secondary" onClick={() => addFood(meal.id)}><Plus size={18} aria-hidden="true" />Adicionar alimento</button>{mealTotals.hasValues && <p>{nutrientFields.filter((field) => mealTotals.availability[field.key]).map((field) => <span key={field.key}>{field.label} <strong>{formatNumber(mealTotals[field.key])} {field.unit}</strong></span>)}</p>}</footer>
        </article>
      })}
      <button className="add-meal" onClick={addMeal}><Plus size={22} aria-hidden="true" />Adicionar refeição</button>
      <p className="fine-print">Valores de referência por 100 g: <a href="https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/taco_4_edicao_ampliada_e_revisada.pdf" target="_blank" rel="noreferrer">TACO, 4ª edição, NEPA/Unicamp</a>. Valores aproximados conforme o preparo informado. {DISCLAIMER}</p>
    </div>

    <aside className="plan-summary" aria-label="Resumo do dia">
      <Plate totals={dayTotals} />
      <div className="plan-summary-copy">
        <MacroLegend totals={dayTotals} />
        {target > 0 && <div className="protein-goal"><p>Proteína: {formatNumber(dayTotals.protein)} de {formatNumber(target)} g</p><div role="progressbar" aria-label="Meta de proteína" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(dayTotals.protein / target * 100))}><i style={{ width: `${Math.min(100, dayTotals.protein / target * 100)}%` }} /></div></div>}
        <p className="summary-note">Só os valores preenchidos entram na soma.</p>
      </div>
      <div className="plan-summary-actions">
        <button className="button button-dark" onClick={onSave} disabled={!ready}>Salvar nova versão</button>
        <button className="button button-outline" onClick={onPrint} disabled={!draft.name.trim()}>Salvar como PDF</button>
        <button className="button button-outline" onClick={onSharePdf} disabled={!ready}>Enviar PDF</button>
        <button className="button button-plain" onClick={onNewPlan}>Começar outro plano</button>
      </div>
      <p className="summary-note">{ready ? 'O rascunho se salva sozinho neste navegador. Cada versão vai para Versões salvas.' : 'Dê um nome ao plano para poder salvar.'}</p>
    </aside>
  </div>
}
