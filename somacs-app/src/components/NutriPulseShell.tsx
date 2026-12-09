import { useState, type ReactNode } from 'react'
import {
  Activity,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardCheck,
  FileText,
  Home,
  LayoutDashboard,
  MoreHorizontal,
  Plus,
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
  | 'today' | 'patients' | 'evaluations' | 'diets' | 'calendar' | 'finance' | 'reports' | 'settings'
  | 'home' | 'diet' | 'substitutions' | 'diary' | 'evolution' | 'goals' | 'appointments' | 'profile'

interface NavigationItem {
  id: NutriPulseSection
  label: string
  icon: LucideIcon
}

const professionalItems: NavigationItem[] = [
  { id: 'today', label: 'Hoje', icon: LayoutDashboard },
  { id: 'patients', label: 'Pacientes', icon: Users },
  { id: 'evaluations', label: 'Avaliações', icon: ClipboardCheck },
  { id: 'diets', label: 'Dietas', icon: Utensils },
  { id: 'calendar', label: 'Agenda', icon: CalendarDays },
  { id: 'finance', label: 'Financeiro', icon: Wallet },
  { id: 'reports', label: 'Relatórios', icon: FileText },
  { id: 'settings', label: 'Configurações', icon: Settings },
]

const patientItems: NavigationItem[] = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'diet', label: 'Minha dieta', icon: Utensils },
  { id: 'substitutions', label: 'Substituições', icon: Repeat2 },
  { id: 'diary', label: 'Diário alimentar', icon: BookOpen },
  { id: 'evolution', label: 'Minha evolução', icon: ChartNoAxesCombined },
  { id: 'goals', label: 'Metas', icon: Target },
  { id: 'appointments', label: 'Consultas', icon: CalendarDays },
  { id: 'profile', label: 'Perfil', icon: Activity },
]

interface Props {
  area: NutriPulseArea
  section: NutriPulseSection
  title: string
  subtitle: string
  headerTools?: ReactNode
  children: ReactNode
  onAreaChange: (area: NutriPulseArea) => void
  onNavigate: (section: NutriPulseSection) => void
  onQuickAction: (action: 'patient' | 'diet') => void
}

export function NutriPulseShell({ area, section, title, subtitle, headerTools, children, onAreaChange, onNavigate, onQuickAction }: Props) {
  const [moreOpen, setMoreOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)
  const items = area === 'professional' ? professionalItems : patientItems
  const mobilePrimary = area === 'professional' ? ['today', 'calendar', 'patients', 'diets'] : ['home', 'diet', 'diary', 'evolution']
  const mobileItems = mobilePrimary.map((id) => items.find((item) => item.id === id)).filter((item): item is NavigationItem => Boolean(item))
  const remainingItems = items.filter((item) => !mobilePrimary.includes(item.id))
  const activeItem = items.find((item) => item.id === section)

  function navigate(id: NutriPulseSection) {
    onNavigate(id)
    setMoreOpen(false)
  }

  function chooseAction(action: 'patient' | 'diet') {
    onQuickAction(action)
    setQuickOpen(false)
  }

  return <div className="product-shell">
    <aside className="product-sidebar" aria-label="Navegação principal">
      <a className="product-brand" href="#inicio" onClick={(event) => { event.preventDefault(); navigate(area === 'professional' ? 'today' : 'home') }}>
        <span className="product-brand-mark">N</span>
        <span><strong>{productName}</strong><small>GESTÃO NUTRICIONAL</small></span>
      </a>
      <div className="sidebar-demo-tag"><span /> Área demonstrativa</div>
      <p className="sidebar-label">{area === 'professional' ? 'AMBIENTE PROFISSIONAL' : 'AMBIENTE DO PACIENTE'}</p>
      <nav className="sidebar-navigation">
        {items.map((item) => <button key={item.id} className={`sidebar-link ${section === item.id ? 'is-active' : ''}`} onClick={() => navigate(item.id)}>
          <item.icon size={18} strokeWidth={1.8} aria-hidden="true" /><span>{item.label}</span>
        </button>)}
      </nav>
      <div className="sidebar-footer">
        <div className="sidebar-avatar">NP</div>
        <div><strong>{area === 'professional' ? 'Consultório exemplo' : 'Perfil demonstração'}</strong><small>Modo de demonstração</small></div>
      </div>
    </aside>

    <div className="product-workspace">
      <header className="product-topbar">
        <div className="mobile-brand"><span className="product-brand-mark">N</span><strong>{productName}</strong></div>
        <div className="topbar-context"><span className="topbar-context-label">Você está em</span><span className="topbar-context-value">{area === 'professional' ? 'Ambiente profissional' : 'Área do paciente'}</span></div>
        <div className="topbar-tools">
          {headerTools}
          <button className="area-switch" aria-label={area === 'professional' ? 'Visualizar área do paciente' : 'Voltar ao ambiente profissional'} onClick={() => { onAreaChange(area === 'professional' ? 'patient' : 'professional'); setMoreOpen(false) }}>
            <span className="area-switch-icon"><Users size={16} /></span>
            <span>{area === 'professional' ? 'Área do paciente' : 'Área profissional'}</span>
          </button>
        </div>
      </header>

      <div className="demo-banner" role="note">
        <span className="demo-banner-icon">i</span>
        <span><strong>Demonstração visual.</strong> A troca entre áreas não representa login nem controla permissões. Dados de exemplo estão identificados.</span>
      </div>

      <main className="product-main">
        <div className="content-heading">
          <div><p className="content-eyebrow">{area === 'professional' ? 'NUTRIPULSE PROFISSIONAL' : 'NUTRIPULSE PACIENTE'}</p><h1>{title}</h1><p>{subtitle}</p></div>
          {activeItem && <span className="active-section-pill"><activeItem.icon size={15} />{activeItem.label}</span>}
        </div>
        {children}
      </main>

      <footer className="product-footer">NutriPulse · Dados do SOMACS ficam neste navegador; a Agenda Google é conectada separadamente.</footer>
    </div>

    <nav className="mobile-bottom-nav" aria-label="Navegação mobile">
      {mobileItems.map((item) => <button key={item.id} className={section === item.id ? 'is-active' : ''} onClick={() => navigate(item.id)} aria-current={section === item.id ? 'page' : undefined}>
        <item.icon size={19} strokeWidth={1.8} /><span>{item.label}</span>
      </button>)}
      <button className={moreOpen || remainingItems.some((item) => item.id === section) ? 'is-active' : ''} onClick={() => { setMoreOpen(!moreOpen); setQuickOpen(false) }} aria-expanded={moreOpen}>
        {moreOpen ? <X size={19} /> : <MoreHorizontal size={19} />}<span>Mais</span>
      </button>
    </nav>

    {moreOpen && <div className="mobile-more-menu" role="menu">
      <p>{area === 'professional' ? 'Outras áreas profissionais' : 'Outras áreas do paciente'}</p>
      {remainingItems.map((item) => <button key={item.id} role="menuitem" className={section === item.id ? 'is-active' : ''} onClick={() => navigate(item.id)}><item.icon size={17} />{item.label}</button>)}
    </div>}

    {area === 'professional' && <>
      <button className="mobile-quick-button" aria-label="Abrir ações rápidas" onClick={() => { setQuickOpen(!quickOpen); setMoreOpen(false) }}>{quickOpen ? <X size={21} /> : <Plus size={22} />}</button>
      {quickOpen && <div className="quick-actions-menu" role="menu">
        <strong>Acesso rápido</strong>
        <button role="menuitem" onClick={() => chooseAction('patient')}><Users size={17} />Cadastrar paciente</button>
        <button role="menuitem" onClick={() => chooseAction('diet')}><Utensils size={17} />Montar dieta</button>
      </div>}
    </>}
  </div>
}
