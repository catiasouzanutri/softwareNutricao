import { ChevronDown } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { foodCatalog, foodFromName, searchFoods } from '../foodCatalog'

/** Campo de alimento com a tabela inteira: a seta mostra tudo, digitar filtra. */
export function FoodSearch({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  // com um alimento já escolhido, a lista volta a mostrar tudo
  const results = !open ? [] : foodFromName(value) ? foodCatalog : searchFoods(value)

  function show() { setOpen(true); setActive(-1) }
  function choose(name: string) { onChange(name); setOpen(false) }
  function move(step: number) {
    if (!open) { show(); return }
    const next = Math.max(0, Math.min(results.length - 1, active + step))
    setActive(next)
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' })
  }

  return <div className="food-name-field food-search" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
    <label htmlFor={id}>Alimento</label>
    <div className="food-search-box">
      <input ref={input} id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined} autoComplete="off" value={value} placeholder="Digite ou toque na seta" onClick={show}
        onChange={(event) => { onChange(event.target.value); show() }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') { event.preventDefault(); move(1) }
          if (event.key === 'ArrowUp') { event.preventDefault(); move(-1) }
          if (event.key === 'Enter' && open && results[active]) { event.preventDefault(); choose(results[active].name) }
          if (event.key === 'Escape') setOpen(false)
        }} />
      <button type="button" className="food-search-toggle" aria-label="Ver todos os alimentos" onMouseDown={(event) => event.preventDefault()} onClick={() => { if (open) setOpen(false); else { input.current?.focus({ preventScroll: true }); show() } }}><ChevronDown size={20} aria-hidden="true" /></button>
    </div>
    {open && <div className="food-search-popup" onMouseDown={(event) => event.preventDefault()}>
      <p>{results.length === 0 ? 'Não está na tabela TACO. Preencha os macros à mão.' : `${results.length} ${results.length === 1 ? 'alimento' : 'alimentos'}`}</p>
      <ul id={`${id}-list`} role="listbox" aria-label="Alimentos">
        {results.map((item, index) => <li key={item.id} id={`${id}-${index}`} role="option" aria-selected={index === active} onClick={() => choose(item.name)}><span>{item.name}</span><small>{Math.round(item.calories)} kcal</small></li>)}
      </ul>
    </div>}
  </div>
}
