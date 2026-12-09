import { formatNumber, totalsForFoods } from '../storage'
import { macroShares, sortMeals } from '../macros'
import type { Meal, NutrientTotals } from '../types'

function slicePath(start: number, end: number, radius: number) {
  const point = (turn: number) => {
    const angle = turn * Math.PI * 2 - Math.PI / 2
    return `${(100 + radius * Math.cos(angle)).toFixed(2)} ${(100 + radius * Math.sin(angle)).toFixed(2)}`
  }
  return `M100 100 L${point(start)} A${radius} ${radius} 0 ${end - start > .5 ? 1 : 0} 1 ${point(end)} Z`
}

/** O prato: divide as calorias dos macros registrados em fatias. */
export function Plate({ totals }: { totals: NutrientTotals }) {
  const shares = macroShares(totals)
  const filled = shares.some((macro) => macro.share > 0)
  const kcal = totals.availability.calories ? formatNumber(Math.round(totals.calories)) : '—'
  const description = filled ? `Prato do dia: ${kcal} kcal. ${shares.map((macro) => `${macro.label} ${macro.percent}%`).join(', ')}.` : 'Prato vazio: nenhum macro registrado.'
  const slices = shares.map((macro, index) => {
    const start = shares.slice(0, index).reduce((sum, item) => sum + item.share, 0)
    return { ...macro, start, end: start + macro.share }
  })
  return <svg className="plate" viewBox="0 0 200 200" role="img" aria-label={description}>
    <circle cx="100" cy="100" r="99" fill="#fff" />
    <circle cx="100" cy="100" r="93" fill="none" stroke="var(--jabuticaba)" strokeOpacity=".14" />
    {filled ? slices.filter((slice) => slice.share > 0).map((slice) => slice.share > .999
      ? <circle key={slice.key} cx="100" cy="100" r="76" fill={slice.color} />
      : <path key={slice.key} d={slicePath(slice.start, slice.end, 76)} fill={slice.color} stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" />)
      : <g fill="var(--chuchu-claro)" stroke="var(--field-line)" strokeWidth="1.5" strokeDasharray="4 5"><circle cx="100" cy="100" r="76" /><path d="M100 24V100M100 100l66 38M100 100l-66 38" /></g>}
    <circle cx="100" cy="100" r="37" fill="#fff" />
    <text x="100" y="103" textAnchor="middle" className="plate-value">{kcal}</text>
    <text x="100" y="118" textAnchor="middle" className="plate-unit">kcal</text>
  </svg>
}

export function MacroLegend({ totals }: { totals: NutrientTotals }) {
  return <dl className="macro-legend">{macroShares(totals).map((macro) => <div key={macro.key}>
    <dt><i style={{ background: macro.color }} />{macro.label}</dt>
    <dd><strong>{totals.availability[macro.key] ? formatNumber(macro.grams) : '—'}<small> g</small></strong><span>{macro.share > 0 ? `${macro.percent}%` : ''}</span></dd>
  </div>)}</dl>
}

/** Refeições lado a lado, na ordem do dia. A altura mostra as calorias e as cores, os macros. */
export function DayMeals({ meals }: { meals: Meal[] }) {
  const items = sortMeals(meals).map((meal) => ({ meal, totals: totalsForFoods(meal.foods) }))
  const max = Math.max(1, ...items.map((item) => item.totals.calories))
  return <ol className="day-meals">{items.map(({ meal, totals }) => <li key={meal.id}>
    <div className="day-meal-track" aria-hidden="true"><div className="day-meal-bar" style={{ height: `${Math.max(3, totals.calories / max * 100)}%` }}>
      {macroShares(totals).filter((macro) => macro.share > 0).map((macro) => <i key={macro.key} style={{ flexGrow: macro.share, background: macro.color }} />)}
    </div></div>
    <time>{meal.time || 'Sem horário'}</time><strong>{meal.name || 'Refeição'}</strong>
    <span>{totals.availability.calories ? `${formatNumber(Math.round(totals.calories))} kcal` : 'Sem calorias'}</span>
  </li>)}</ol>
}
