import { DISCLAIMER, emptyFood, emptyMeal, formatNumber, makeId, totalsForFoods } from '../storage'
import type { Food, FoodUnit, Meal, Patient, PlanDraft } from '../types'
import { foodCatalog, foodFromName, foodUnits, nutrientsFor } from '../foodCatalog'

interface Props {
  patients: Patient[]
  draft: PlanDraft
  notice: string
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

export function PlanEditor({ patients, draft, notice, onChange, onSave, onNewPlan, onPrint, onSharePdf }: Props) {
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

  return <section className="page-panel plan-editor">
    <div className="page-heading"><div><p className="eyebrow">MONTAGEM</p><h1>Plano alimentar</h1><p className="page-description">Registre apenas as informações que você inserir.</p></div><button className="button button-secondary" onClick={onNewPlan}>＋ Novo plano</button></div>
    <div className="editor-toolbar"><label className="field-label">Paciente<select value={draft.patientId} onChange={(event) => update({ patientId: event.target.value })}>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></label><label className="field-label plan-name-field">Nome do plano<input value={draft.name} onChange={(event) => update({ name: event.target.value })} placeholder="Ex.: Dieta de dezembro" /></label></div>
    <div className="plan-options"><label className="field-label protein-goal-field">Meta de proteína por dia <span className="optional-tag">OPCIONAL</span><div className="input-suffix"><input type="number" min="0" step="0.1" value={draft.proteinTarget} onChange={(event) => update({ proteinTarget: event.target.value })} placeholder="0" /><span>g</span></div></label><label className="field-label observations-field">Observações do plano <span className="optional-tag">OPCIONAL</span><textarea rows={2} value={draft.observations} onChange={(event) => update({ observations: event.target.value })} placeholder="Anotações inseridas por você" /></label></div>

    <div className="meal-list-heading"><div><p className="eyebrow">REFEIÇÕES</p><h2>Estrutura do dia</h2></div><button className="button button-secondary" onClick={addMeal}>＋ Adicionar refeição</button></div>
    <datalist id="somacs-food-catalog">{foodCatalog.map((item)=><option key={item.id} value={item.name} />)}</datalist>
    {draft.meals.length === 0 ? <div className="empty-panel"><span className="empty-panel-mark">＋</span><strong>Nenhuma refeição adicionada</strong><p>Crie a primeira refeição e adicione os alimentos que você deseja registrar.</p></div> : <div className="meal-list">{draft.meals.map((meal, index) => {
      const mealTotals = totalsForFoods(meal.foods)
      return <article className="meal-card" key={meal.id}>
        <div className="meal-card-top"><span className="meal-number">{String(index + 1).padStart(2, '0')}</span><label className="field-label meal-name-field">Refeição<input value={meal.name} onChange={(event) => updateMeal(meal.id, { name: event.target.value })} placeholder="Ex.: Café da manhã" /></label><label className="field-label meal-time-field">Horário<input type="time" aria-label={`Horário da refeição ${index + 1}`} value={meal.time} onInput={(event) => updateMeal(meal.id, { time: event.currentTarget.value })} /></label><div className="meal-actions"><button className="icon-action" aria-label="Duplicar refeição" title="Duplicar refeição" onClick={() => copyMeal(meal)}>⧉</button><button className="icon-action danger-action" aria-label="Apagar refeição" title="Apagar refeição" onClick={() => update({ meals: draft.meals.filter((item) => item.id !== meal.id) })}>×</button></div></div>
        {meal.foods.length === 0 ? <p className="no-foods">Adicione alimentos a esta refeição.</p> : <div className="food-list">{meal.foods.map((food) => <div className="food-card" key={food.id}>
          <label className="field-label catalog-picker">Preencher macros automaticamente<select value={food.catalogId ?? ''} onChange={(event) => { const item = foodCatalog.find((entry)=>entry.id===event.target.value); if (item) changeFoodName(meal.id, food, item.name) }}><option value="">Escolha um alimento da tabela</option>{foodCatalog.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <div className="food-main-fields"><label className="field-label food-name-field">Alimento<input list="somacs-food-catalog" value={food.name} onChange={(event) => changeFoodName(meal.id, food, event.target.value)} placeholder="Digite ou busque um alimento" /></label><label className="field-label food-quantity-field">Quantidade<div className="quantity-fields"><input type="number" min="0" step="0.1" value={food.quantity} onChange={(event) => changeFoodAmount(meal.id, food, { quantity: event.target.value })} placeholder="0" /><select value={food.unit} onChange={(event) => changeFoodAmount(meal.id, food, { unit: event.target.value as FoodUnit })}>{(foodCatalog.find((item)=>item.id===food.catalogId) ? ['g', ...Object.keys(foodCatalog.find((item)=>item.id===food.catalogId)!.portions)] as FoodUnit[] : foodUnits).map((unit) => <option key={unit}>{unit}</option>)}</select></div></label><button className="icon-action food-delete" aria-label="Apagar alimento" title="Apagar alimento" onClick={() => updateMeal(meal.id, { foods: meal.foods.filter((item) => item.id !== food.id) })}>×</button></div>
          {food.catalogId ? <p className="food-catalog-note">Macros calculados automaticamente pela quantidade · referência por 100 g. Porções caseiras são aproximações.</p> : <p className="food-catalog-note">Busque um alimento da lista para calcular macros ou digite outro e preencha manualmente.</p>}
          {food.catalogId && food.calories && <p className="auto-macro-result"><strong>{food.calories} kcal</strong><span>Proteína {food.protein} g</span><span>Carboidrato {food.carbohydrates} g</span><span>Gordura {food.fat} g</span></p>}
          <label className="field-label substitution-field">Trocas equivalentes <span className="optional-tag">OPCIONAL</span><input value={food.substitutions} onChange={(event) => updateFood(meal.id, food.id, { substitutions: event.target.value })} placeholder="Ex.: alimento e quantidade equivalente" /></label>
          <div className="nutrient-grid">{nutrientFields.map((field) => <label className="field-label nutrient-field" key={field.key}>{field.label} <span>({field.unit})</span><input type="number" min="0" step="0.1" value={food[field.key]} onChange={(event) => updateFood(meal.id, food.id, { [field.key]: event.target.value, catalogId: undefined })} placeholder="—" /></label>)}</div>
          <button className="copy-food" onClick={() => updateMeal(meal.id, { foods: [...meal.foods, { ...food, id: makeId() }] })}>Duplicar alimento</button>
        </div>)}</div>}
        <div className="meal-card-bottom"><button className="button button-quiet add-food-button" onClick={() => addFood(meal.id)}>＋ Adicionar alimento</button><NutrientSummary totals={mealTotals} label="Total da refeição" /></div>
      </article>
    })}</div>}

    <section className="daily-totals"><div><p className="eyebrow">RESUMO DO DIA</p><h2>Totais registrados</h2><p>Somente valores preenchidos são somados.</p></div><NutrientSummary totals={dayTotals} label="Total do dia" large /></section>
    <div className="save-plan-bar">{notice && <p className="inline-notice" role="status">{notice}</p>}<div className="save-plan-actions"><button className="button button-secondary" onClick={onPrint} disabled={!draft.name.trim()}>Salvar como PDF</button><button className="button button-secondary" onClick={onSharePdf} disabled={!draft.name.trim() || !draft.patientId}>Enviar PDF</button><button className="button button-primary" onClick={onSave} disabled={!draft.name.trim() || !draft.patientId}>Salvar nova versão</button></div><small>O rascunho é salvo neste navegador. “Salvar nova versão” registra no histórico. Os dados não sincronizam entre aparelhos; use o backup JSON para transferir. Para compartilhar o PDF já anexado, o endereço precisa ser HTTPS; no endereço local, o navegador só permite baixá-lo.</small></div>
    <p className="food-data-source">Alimentos e valores de referência por 100 g: <a href="https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/taco_4_edicao_ampliada_e_revisada.pdf" target="_blank" rel="noreferrer">TACO, 4ª edição · NEPA/Unicamp</a>. Valores aproximados conforme o preparo informado.</p>
    <p className="plan-disclaimer">{DISCLAIMER}</p>
  </section>
}

function NutrientSummary({ totals, label, large = false }: { totals: ReturnType<typeof totalsForFoods>; label: string; large?: boolean }) {
  return <div className={`nutrient-summary ${large ? 'nutrient-summary-large' : ''}`} aria-label={label}>
    {nutrientFields.map((field) => <div key={field.key}><span>{field.label}</span><strong>{totals.availability[field.key] ? formatNumber(totals[field.key]) : '—'} <small>{field.unit}</small></strong></div>)}
  </div>
}
