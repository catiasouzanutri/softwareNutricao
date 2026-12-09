import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  LockKeyhole,
  type LucideIcon,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { NutriPulseArea, NutriPulseSection } from './NutriPulseShell'

const demoAppointments = [
  { time: '09:00', label: 'Paciente demonstração 01', kind: 'Retorno' },
  { time: '10:30', label: 'Paciente demonstração 02', kind: 'Primeira consulta' },
  { time: '14:00', label: 'Paciente demonstração 03', kind: 'Retorno' },
]

const demoWeek = [
  { day: 'Seg', consultas: 3 }, { day: 'Ter', consultas: 5 }, { day: 'Qua', consultas: 4 },
  { day: 'Qui', consultas: 6 }, { day: 'Sex', consultas: 3 }, { day: 'Sáb', consultas: 2 },
]

export function ProfessionalDashboard({ onNavigate }: { onNavigate: (section: NutriPulseSection) => void }) {
  return <div className="dashboard-layout">
    <section className="welcome-card">
      <div><span className="welcome-kicker">QUARTA-FEIRA · VISÃO GERAL</span><h2>Bom dia, profissional</h2><p>Um resumo simples para organizar sua rotina.</p></div>
      <div className="welcome-illustration" aria-hidden="true"><span className="welcome-orbit orbit-one"/><span className="welcome-orbit orbit-two"/><span className="welcome-leaf">✳</span></div>
    </section>

    <div className="demo-data-note"><ClipboardList size={16} /><span>Os números e horários desta tela são fictícios, apenas para demonstrar o layout.</span></div>

    <section className="summary-grid" aria-label="Resumo demonstrativo">
      <SummaryCard icon={CalendarClock} label="Consultas hoje" value="04" hint="2 pela manhã · 2 à tarde" tone="teal" />
      <SummaryCard icon={CheckCircle2} label="Retornos pendentes" value="06" hint="Exemplo de acompanhamento" tone="amber" />
      <SummaryCard icon={ClipboardList} label="Pacientes ativos" value="28" hint="Contagem ilustrativa" tone="blue" />
    </section>

    <section className="dashboard-grid">
      <article className="panel chart-panel">
        <div className="panel-heading"><div><p className="panel-kicker">AGENDA DA SEMANA</p><h3>Consultas demonstrativas</h3></div><span className="demo-mini-label">Exemplo</span></div>
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={demoWeek} margin={{ top: 12, right: 8, left: -24, bottom: 0 }}>
              <defs><linearGradient id="appointmentsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0f766e" stopOpacity={0.2} /><stop offset="100%" stopColor="#0f766e" stopOpacity={0.01} /></linearGradient></defs>
              <CartesianGrid stroke="#e8eef1" strokeDasharray="3 5" vertical={false} />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#7b8991', fontSize: 11 }} dy={8} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#7b8991', fontSize: 10 }} />
              <Tooltip cursor={{ stroke: '#9bc9c4', strokeDasharray: '4 4' }} contentStyle={{ borderRadius: 12, border: '1px solid #e4ebee', fontSize: 12 }} />
              <Area type="monotone" dataKey="consultas" name="Consultas" stroke="#0f766e" strokeWidth={2.5} fill="url(#appointmentsFill)" activeDot={{ r: 5, fill: '#0f766e' }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </article>

      <article className="panel agenda-panel">
        <div className="panel-heading"><div><p className="panel-kicker">PRÓXIMOS HORÁRIOS</p><h3>Agenda de exemplo</h3></div><button className="text-link" onClick={() => onNavigate('calendar')}>Ver agenda <ArrowRight size={14} /></button></div>
        <div className="appointment-list">{demoAppointments.map((appointment, index) => <div className="appointment-row" key={appointment.time}><time>{appointment.time}</time><span className={`appointment-dot dot-${index + 1}`} /><div><strong>{appointment.label}</strong><small>{appointment.kind}</small></div></div>)}</div>
        <button className="panel-action" onClick={() => onNavigate('patients')}>Ir para pacientes <ArrowRight size={15} /></button>
      </article>
    </section>

    <section className="next-step-card"><div className="next-step-icon"><LockKeyhole size={18} /></div><div><strong>Área de paciente prevista desde o início</strong><p>O botão “Área do paciente” mostra o layout de demonstração. Contas e permissões entram na etapa de autenticação.</p></div></section>
  </div>
}

export function PatientHome({ onNavigate }: { onNavigate: (section: NutriPulseSection) => void }) {
  return <div className="patient-home-layout">
    <section className="patient-welcome-card"><div><span className="welcome-kicker">ÁREA DO PACIENTE</span><h2>Seu espaço de acompanhamento</h2><p>Esta prévia mostra onde ficarão seus conteúdos quando a conta e o vínculo com o consultório forem implementados.</p></div><div className="patient-welcome-icon"><CheckCircle2 size={28} /></div></section>
    <div className="demo-data-note"><ClipboardList size={16} /><span>Nenhuma conta foi conectada. Não há dados pessoais sincronizados nesta demonstração.</span></div>
    <section className="patient-home-grid">
      <PatientShortcut title="Minha dieta" description="Acesse o plano que o consultório publicar para você." icon={ClipboardList} onClick={() => onNavigate('diet')} />
      <PatientShortcut title="Minha evolução" description="Consulte registros liberados para a área do paciente." icon={CheckCircle2} onClick={() => onNavigate('evolution')} />
      <PatientShortcut title="Próxima consulta" description="Os horários aparecerão quando a agenda estiver conectada." icon={CalendarClock} onClick={() => onNavigate('appointments')} />
    </section>
    <div className="patient-empty-state"><span className="empty-state-mark"><LockKeyhole size={19} /></span><strong>Conteúdo compartilhado aparecerá aqui</strong><p>Somente informações liberadas pelo profissional serão exibidas nesta área.</p></div>
  </div>
}

export function FeaturePreview({ title, description, icon: Icon, area, action, onAction }: {
  title: string
  description: string
  icon: LucideIcon
  area: NutriPulseArea
  action?: string
  onAction?: () => void
}) {
  return <section className="feature-preview">
    <div className="preview-icon"><Icon size={23} strokeWidth={1.7} /></div>
    <span className="preview-status">ESTRUTURA DA ETAPA 1</span>
    <h2>{title}</h2>
    <p>{description}</p>
    <div className="preview-boundary"><LockKeyhole size={16} /><span>{area === 'professional' ? 'Esta tela é apenas um ponto de navegação. O módulo funcional será feito na etapa correspondente.' : 'A área existe na navegação; os dados só serão mostrados depois de autenticação e liberação do profissional.'}</span></div>
    {action && onAction && <button className="preview-action" onClick={onAction}>{action}<ArrowRight size={15} /></button>}
  </section>
}

function SummaryCard({ icon: Icon, label, value, hint, tone }: { icon: LucideIcon; label: string; value: string; hint: string; tone: string }) {
  return <article className="summary-card"><span className={`summary-icon tone-${tone}`}><Icon size={18} /></span><div className="summary-copy"><span>{label}</span><strong>{value}</strong><small>{hint}</small></div></article>
}

function PatientShortcut({ title, description, icon: Icon, onClick }: { title: string; description: string; icon: LucideIcon; onClick: () => void }) {
  return <button className="patient-shortcut" onClick={onClick}><span className="shortcut-icon"><Icon size={20} /></span><span className="shortcut-copy"><strong>{title}</strong><small>{description}</small></span><ArrowRight size={17} className="shortcut-arrow" /></button>
}
