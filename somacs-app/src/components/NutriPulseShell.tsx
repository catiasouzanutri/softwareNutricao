import { useState, type ReactNode } from 'react'
import {
  CircleUser,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Home,
  MoreHorizontal,
  Repeat2,
  Settings,
  Target,
  Utensils,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import { productName } from '../branding'

export type NutriPulseArea = 'professional' | 'patient'
export type NutriPulseSection =
  | 'today' | 'patients' | 'evaluations' | 'diets' | 'foods' | 'calendar' | 'finance' | 'reports' | 'settings'
  | 'home' | 'diet' | 'substitutions' | 'diary' | 'evolution' | 'goals' | 'appointments' | 'profile'

interface NavigationItem {
  id: NutriPulseSection
  label: string
  icon: LucideIcon
  soon?: boolean
}

const professionalItems: NavigationItem[] = [
  { id: 'today', label: 'Início', icon: Home },
  { id: 'patients', label: 'Pacientes', icon: Users },
  { id: 'calendar', label: 'Agenda', icon: CalendarDays },
  { id: 'evaluations', label: 'Avaliações', icon: ChartNoAxesCombined },
  { id: 'diets', label: 'Planos alimentares', icon: Utensils },
  { id: 'foods', label: 'Alimentos e receitas', icon: BookOpen },
  { id: 'finance', label: 'Financeiro', icon: Wallet },
  { id: 'settings', label: 'Configurações', icon: Settings },
]

const patientItems: NavigationItem[] = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'diet', label: 'Minha dieta', icon: Utensils },
  { id: 'evolution', label: 'Minha evolução', icon: ChartNoAxesCombined },
  { id: 'substitutions', label: 'Substituições', icon: Repeat2, soon: true },
  { id: 'diary', label: 'Diário alimentar', icon: BookOpen, soon: true },
  { id: 'goals', label: 'Metas', icon: Target, soon: true },
  { id: 'appointments', label: 'Consultas', icon: CalendarDays, soon: true },
  { id: 'profile', label: 'Perfil', icon: CircleUser, soon: true },
]

interface Props {
  /** Com nuvem, os avisos de "só neste navegador" não se aplicam. */
  cloud?: boolean
  area: NutriPulseArea
  section: NutriPulseSection
  title: string
  subtitle: ReactNode
  headerTools?: ReactNode
  children: ReactNode
  onAreaChange: (area: NutriPulseArea) => void
  onNavigate: (section: NutriPulseSection) => void
}

export function BrandMark() {
  return <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#124b35" stroke="#ffffff66" />
    <path d="M20 13.5c-2.4-2.2-9-2.6-9.6 5.2-.5 7 4.4 13.6 9.6 11 5.2 2.6 10.1-4 9.6-11-.6-7.800-7.200-7.400-9.600-5.200Z" fill="none" stroke="#f2bdb8" strokeWidth="2" strokeLinejoin="round" />
    <path d="M20.5 11c0-3.600 2.600-5.600 6-5.400 0 3.600-2.600 5.600-6 5.400Z" fill="#f2bdb8" />
    <path d="M13.500 22h3.500l2-4 2.800 7 2-3h2.700" fill="none" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

export function NutriPulseShell({ cloud, area, section, title, subtitle, headerTools, children, onAreaChange, onNavigate }: Props) {
  const [moreOpen, setMoreOpen] = useState(false)
  const items = area === 'professional' ? professionalItems : patientItems
  const mobilePrimary = area === 'professional' ? ['today', 'patients', 'calendar', 'diets'] : ['home', 'diet', 'evolution']
  const mobileItems = items.filter((item) => mobilePrimary.includes(item.id))
  const remainingItems = items.filter((item) => !mobilePrimary.includes(item.id))

  function navigate(id: NutriPulseSection) {
    onNavigate(id)
    setMoreOpen(false)
    window.scrollTo(0, 0)
  }

  function changeArea(next: NutriPulseArea) {
    if (next !== area) onAreaChange(next)
    setMoreOpen(false)
    window.scrollTo(0, 0)
  }

  const areaSwitch = <div className="area-switch" role="group" aria-label="Área do app">
    <button aria-pressed={area === 'professional'} onClick={() => changeArea('professional')}>Consultório</button>
    <button aria-pressed={area === 'patient'} onClick={() => changeArea('patient')}>Paciente</button>
  </div>

  const link = (item: NavigationItem) => <button key={item.id} className="sidebar-link" aria-current={section === item.id ? 'page' : undefined} onClick={() => navigate(item.id)}>
    <item.icon size={20} strokeWidth={2} aria-hidden="true" /><span>{item.label}</span>
  </button>

  return <div className="product-shell" data-area={area}>
    <aside className="product-sidebar">
      <a className="product-brand" href="#inicio" onClick={(event) => { event.preventDefault(); navigate(area === 'professional' ? 'today' : 'home') }}><BrandMark /><strong>{productName}</strong></a>
      <nav className="sidebar-navigation" aria-label="Navegação principal">
        {items.filter((item) => !item.soon).map(link)}
        {items.some((item) => item.soon) && <p className="sidebar-label">Em breve</p>}
        {items.filter((item) => item.soon).map(link)}
      </nav>
      <div className="sidebar-footer">{areaSwitch}<p>{area === 'professional' ? cloud ? 'Seus dados são salvos na nuvem.' : 'Os dados ficam só neste navegador. Faça backup em Configurações.' : 'Prévia do que o paciente vê. Esta troca não é um login nem controla permissões.'}</p></div>
    </aside>

    <div className="product-workspace">
      <header className="mobile-topbar"><span className="product-brand"><BrandMark /><strong>{productName}</strong></span>{areaSwitch}</header>
      <main className="product-main">
        <div className="content-heading"><div><h1>{title}</h1><p>{subtitle}</p></div>{headerTools}</div>
        {children}
      </main>
      <footer className="product-footer">{area === 'patient' ? 'Prévia da área do paciente. Não é um login nem controla permissões.' : cloud ? 'Seus dados são salvos na nuvem.' : 'Os dados ficam só neste navegador.'} A Agenda Google é conectada à parte.</footer>
    </div>

    <nav className="mobile-bottom-nav" aria-label="Navegação do celular">
      {mobileItems.map((item) => <button key={item.id} onClick={() => navigate(item.id)} aria-current={section === item.id ? 'page' : undefined}><item.icon size={22} aria-hidden="true" /><span>{item.id === 'diets' ? 'Planos' : item.label}</span></button>)}
      <button data-active={remainingItems.some((item) => item.id === section) || undefined} onClick={() => setMoreOpen(!moreOpen)} aria-expanded={moreOpen}>{moreOpen ? <X size={22} aria-hidden="true" /> : <MoreHorizontal size={22} aria-hidden="true" />}<span>Mais</span></button>
    </nav>

    {moreOpen && <div className="mobile-menu mobile-more-menu">
      {remainingItems.map((item) => <button key={item.id} aria-current={section === item.id ? 'page' : undefined} onClick={() => navigate(item.id)}><item.icon size={20} aria-hidden="true" />{item.label}{item.soon && <small>Em breve</small>}</button>)}
    </div>}
  </div>
}
