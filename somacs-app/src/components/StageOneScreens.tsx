import { CalendarDays, ChevronRight, type LucideIcon } from 'lucide-react'
import { DISCLAIMER, formatDate, latestVersions, totalsForFoods } from '../storage'
import { amountLabel, sortMeals } from '../macros'
import type { AppData, Patient, PlanVersion } from '../types'
import type { NutriPulseSection } from './NutriPulseShell'
import { DayMeals, MacroLegend, Plate } from './Plate'

interface DashboardProps {
  data: AppData
  onNavigate: (section: NutriPulseSection) => void
  onOpenPatient: (patientId: string) => void
  onNewPatient: () => void
  onUseExample: () => void
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`

export function ProfessionalDashboard({ data, onNavigate, onOpenPatient, onNewPatient, onUseExample }: DashboardProps) {
  const { draft } = data
  const started = Boolean(draft.name.trim() || draft.meals.length)
  const draftPatient = data.patients.find((patient) => patient.id === draft.patientId)
  const totals = totalsForFoods(draft.meals.flatMap((meal) => meal.foods))

  return <div className="stack">
    <section className="tablecloth">
      <Plate totals={totals} />
      <div className="tablecloth-copy">
        <h2>{started ? draft.name.trim() || 'Plano sem nome' : 'O prato está vazio'}</h2>
        <p>{started ? `Rascunho para ${draftPatient?.name ?? 'paciente não selecionado'}, com ${count(draft.meals.length, 'refeição', 'refeições')}.` : 'Monte um plano e veja aqui como as calorias se dividem entre proteína, carboidrato e gordura.'}</p>
        {started && <MacroLegend totals={totals} />}
        <div className="actions"><button className="button button-dark" onClick={() => onNavigate('diets')}>{started ? 'Continuar plano' : 'Montar plano'}</button>{!started && <button className="button button-outline" onClick={onUseExample}>Usar plano de exemplo</button>}</div>
      </div>
    </section>

    {draft.meals.length > 0 && <section className="panel"><div className="panel-heading"><h2>Refeições do plano</h2><p>Colunas mais altas têm mais calorias.</p></div><DayMeals meals={draft.meals} /></section>}

    <div className="dashboard-columns">
      <section className="panel">
        <div className="panel-heading"><h2>Pacientes</h2><button className="link-button" onClick={() => onNavigate('patients')}>Ver todos</button></div>
        <ul className="simple-list">{data.patients.filter((patient) => !patient.archivedAt).slice(0, 5).map((patient) => {
          const latest = latestVersions(data.versions, patient.id)[0]
          return <li key={patient.id}><button onClick={() => onOpenPatient(patient.id)} aria-label={`Abrir ficha de ${patient.name}`}><Avatar name={patient.name} /><span><strong>{patient.name}</strong><small>{latest ? `${latest.name}, salvo em ${formatDate(latest.savedAt)}` : 'Nenhum plano salvo'}</small></span><ChevronRight size={20} aria-hidden="true" /></button></li>
        })}</ul>
        <button className="button button-secondary" onClick={onNewPatient}>Cadastrar paciente</button>
      </section>
      <section className="panel agenda-panel">
        <CalendarDays size={30} aria-hidden="true" />
        <h2>Agenda</h2><p>Veja e crie consultas na sua Agenda Google sem sair daqui.</p>
        <button className="button button-secondary" onClick={() => onNavigate('calendar')}>Abrir agenda</button>
      </section>
    </div>
  </div>
}

export function PatientHome({ patient, plan, onNavigate }: { patient?: Patient; plan?: PlanVersion; onNavigate: (section: NutriPulseSection) => void }) {
  if (!patient || !plan) return <div className="stack">
    <section className="tablecloth">
      <Plate totals={totalsForFoods([])} />
      <div className="tablecloth-copy"><h2>Seu plano ainda não chegou</h2><p>Ele aparece aqui assim que uma versão for salva no consultório.</p><div className="actions"><button className="button button-dark" onClick={() => onNavigate('evolution')}>Ver minha evolução</button></div></div>
    </section>
  </div>

  const now = new Date().toTimeString().slice(0, 5)
  const next = sortMeals(plan.meals).find((meal) => meal.time && meal.time >= now)
  const totals = totalsForFoods(plan.meals.flatMap((meal) => meal.foods))
  return <div className="stack">
    <section className="tablecloth">
      <Plate totals={totals} />
      <div className="tablecloth-copy"><h2>{plan.name}</h2><p>Versão {plan.versionNumber}, salva em {formatDate(plan.savedAt)}.</p><MacroLegend totals={totals} /><div className="actions"><button className="button button-dark" onClick={() => onNavigate('diet')}>Abrir minha dieta</button></div></div>
    </section>
    {next && <section className="next-meal"><time>{next.time}</time><div><h2>Próxima: {next.name || 'Refeição'}</h2><p>{next.foods.map((food) => [food.name || 'Alimento', food.quantity && `(${amountLabel(food.quantity, food.unit)})`].filter(Boolean).join(' ')).join(', ') || 'Nenhum alimento nesta refeição.'}</p></div></section>}
    {plan.meals.length > 0 && <section className="panel"><div className="panel-heading"><h2>Seu dia</h2></div><DayMeals meals={plan.meals} /></section>}
    <p className="fine-print">{DISCLAIMER}</p>
  </div>
}

export function FeaturePreview({ description, icon: Icon, action, onAction }: { description: string; icon: LucideIcon; action: string; onAction: () => void }) {
  return <section className="feature-preview"><Icon size={34} aria-hidden="true" /><h2>Ainda não está pronto</h2><p>{description}</p><button className="button button-secondary" onClick={onAction}>{action}</button></section>
}

export function Avatar({ name }: { name: string }) {
  return <span className="avatar" aria-hidden="true">{name.trim().charAt(0).toLocaleUpperCase('pt-BR') || 'P'}</span>
}
