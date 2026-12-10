import { useState } from 'react'
import { searchFoods } from '../foodCatalog'
import { formatNumber } from '../storage'

const PAGE = 50

export function FoodsPage() {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const foods = searchFoods(query)

  return <div className="stack">
    <section className="panel dashboard-patients">
      <h2>Alimentos</h2>
      <input type="search" aria-label="Buscar alimento" placeholder="Buscar alimento..." value={query} onChange={(event) => { setQuery(event.target.value); setLimit(PAGE) }} />
      <p className="dashboard-empty">{foods.length} {foods.length === 1 ? 'alimento' : 'alimentos'}. Valores por 100 g (tabela TACO).</p>
      <table>
        <thead><tr><th>Alimento</th><th>kcal</th><th>Proteína</th><th>Carbo.</th><th>Gordura</th></tr></thead>
        <tbody>{foods.slice(0, limit).map((food) => <tr key={food.id}><td>{food.name}</td><td>{Math.round(food.calories)}</td><td>{formatNumber(food.protein)} g</td><td>{formatNumber(food.carbohydrates)} g</td><td>{formatNumber(food.fat)} g</td></tr>)}</tbody>
      </table>
      {foods.length > limit && <button type="button" className="button button-secondary" onClick={() => setLimit(limit + PAGE)}>Mostrar mais</button>}
    </section>
    <p className="fine-print">O cadastro de receitas ainda não está disponível.</p>
  </div>
}
