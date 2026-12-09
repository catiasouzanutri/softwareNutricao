import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase, type ClinicMembership, type PatientGrant, type UserProfile } from '../lib/supabase'
import './auth.css'

type AuthView = 'login' | 'register' | 'forgot' | 'reset'

export function AuthApplication() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [memberships, setMemberships] = useState<ClinicMembership[]>([])
  const [patientGrants, setPatientGrants] = useState<PatientGrant[]>([])
  const [mustSetPassword, setMustSetPassword] = useState(false)
  const accountLoads = useRef(new Set<string>())
  const [view, setView] = useState<AuthView>(window.location.hash.includes('type=recovery') ? 'reset' : 'login')

  useEffect(() => {
    if (!supabase) return
    let mounted = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session)
      setLoading(false)
      if (data.session) void loadAccount(data.session.user)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      setLoading(false)
      if (event === 'PASSWORD_RECOVERY') setView('reset')
      if (nextSession) window.setTimeout(() => { if (mounted) void loadAccount(nextSession.user) }, 0)
      else { setProfile(null); setMemberships([]); setPatientGrants([]) }
    })
    return () => { mounted = false; listener.subscription.unsubscribe() }
    // Supabase's auth listener is the source of truth for session changes.
  }, [])

  async function loadAccount(user: User) {
    if (!supabase || accountLoads.current.has(user.id)) return
    accountLoads.current.add(user.id)
    try {
    setNotice('')
    const profileResult = await supabase.from('profiles').select('id,display_name,phone,created_at').eq('id', user.id).maybeSingle()
    let currentProfile = profileResult.data as UserProfile | null
    if (!currentProfile && user.user_metadata?.account_type === 'nutritionist') {
      const { error } = await supabase.rpc('create_professional_workspace', {
        p_display_name: user.user_metadata.display_name,
        p_phone: user.user_metadata.phone,
        p_crn: user.user_metadata.crn,
        p_professional_name: user.user_metadata.professional_name,
        p_clinic_name: user.user_metadata.clinic_name,
      })
      if (!error) {
        const refreshed = await supabase.from('profiles').select('id,display_name,phone,created_at').eq('id', user.id).maybeSingle()
        currentProfile = refreshed.data as UserProfile | null
      } else setNotice('Sua conta foi confirmada, mas não conseguimos concluir o perfil. Tente sair e entrar novamente.')
    }
    if (profileResult.error) setNotice('Não foi possível carregar o perfil. Confira a conexão e tente novamente.')
    if (currentProfile) setProfile(currentProfile)

    const invitationId = new URLSearchParams(window.location.search).get('invite_id')
    if (invitationId) {
      const accepted = await supabase.rpc('accept_patient_invitation', { p_invitation_id: invitationId })
      if (accepted.error) setNotice('Não foi possível aceitar o convite. Verifique se está usando o e-mail convidado e se o convite ainda é válido.')
      else {
        setMustSetPassword(true)
        const acceptedProfile = await supabase.from('profiles').select('id,display_name,phone,created_at').eq('id', user.id).maybeSingle()
        if (acceptedProfile.data) setProfile(acceptedProfile.data as UserProfile)
        const cleanUrl = new URL(window.location.href)
        cleanUrl.searchParams.delete('invite_id')
        window.history.replaceState({}, '', cleanUrl)
        setNotice('Convite aceito. Seu acesso foi vinculado ao consultório.')
      }
    }

    const [membershipResult, grantResult] = await Promise.all([
      supabase.from('clinic_members').select('clinic_id,role,clinics(name)').eq('user_id', user.id).eq('status', 'active'),
      supabase.from('patient_access_grants').select('clinic_id,clinic_patient_id,status').eq('patient_user_id', user.id).eq('status', 'active'),
    ])
    setMemberships((membershipResult.data ?? []) as unknown as ClinicMembership[])
    setPatientGrants((grantResult.data ?? []) as PatientGrant[])
    } catch {
      setNotice('Não foi possível carregar sua conta. Confira a conexão e tente novamente.')
    } finally {
      accountLoads.current.delete(user.id)
    }
  }

  if (!supabase) return <div className="auth-message"><h1>Configuração pendente</h1><p>Para ativar as contas da Etapa 2, configure a URL e a chave pública do projeto Supabase no arquivo <code>.env.local</code>.</p><p>Enquanto isso, o SOMACS continua abrindo no modo local da Etapa 1.</p></div>
  if (loading) return <div className="auth-message" role="status">Carregando sua sessão…</div>
  if (!session || view === 'reset') return <AuthScreen view={view} setView={setView} notice={notice} setNotice={setNotice} />
  return <AccountHome user={session.user} profile={profile} memberships={memberships} patientGrants={patientGrants} notice={notice} mustSetPassword={mustSetPassword} onPasswordSaved={() => setMustSetPassword(false)} onRefresh={() => loadAccount(session.user)} />
}

function AuthScreen({ view, setView, notice, setNotice }: { view: AuthView; setView: (view: AuthView) => void; notice: string; setNotice: (value: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [fields, setFields] = useState({ email: '', password: '', displayName: '', phone: '', crn: '', professionalName: '', clinicName: '' })
  const update = (key: keyof typeof fields) => (event: React.ChangeEvent<HTMLInputElement>) => setFields((current) => ({ ...current, [key]: event.target.value }))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setNotice('')
    try {
      if (view === 'register') {
        const { error } = await supabase.auth.signUp({
          email: fields.email.trim(), password: fields.password,
          options: { emailRedirectTo: window.location.origin, data: { account_type: 'nutritionist', display_name: fields.displayName.trim(), phone: fields.phone.trim(), crn: fields.crn.trim(), professional_name: fields.professionalName.trim(), clinic_name: fields.clinicName.trim() } },
        })
        if (error) throw error
        setNotice('Cadastro iniciado. Abra o link enviado ao seu e-mail para confirmar a conta e concluir a configuração profissional.')
        setView('login')
      } else if (view === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(fields.email.trim(), { redirectTo: `${window.location.origin}/` })
        if (error) throw error
        setNotice('Se esse e-mail estiver cadastrado, você receberá instruções para redefinir a senha.')
      } else if (view === 'reset') {
        const { error } = await supabase.auth.updateUser({ password: fields.password })
        if (error) throw error
        setNotice('Senha atualizada. Você já pode usar a nova senha.')
        setView('login')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: fields.email.trim(), password: fields.password })
        if (error) throw error
      }
    } catch (error) { setNotice(authError(error)) }
    finally { setBusy(false) }
  }

  const title = view === 'register' ? 'Criar conta profissional' : view === 'forgot' ? 'Recuperar senha' : view === 'reset' ? 'Definir nova senha' : 'Entrar no SOMACS'
  return <main className="auth-page"><section className="auth-card"><div className="auth-brand">SOMACS<span>.</span></div><p className="auth-kicker">ÁREA SEGURA</p><h1>{title}</h1><p className="auth-intro">Sua conta e seus vínculos determinam quais informações você pode acessar.</p>
    <form className="auth-form" onSubmit={submit}>
      {view === 'register' && <>
        <label>Nome completo<input required autoComplete="name" value={fields.displayName} onChange={update('displayName')} /></label>
        <label>Telefone<input required autoComplete="tel" value={fields.phone} onChange={update('phone')} /></label>
        <label>CRN<input required value={fields.crn} onChange={update('crn')} /></label>
        <label>Nome profissional<input required value={fields.professionalName} onChange={update('professionalName')} /></label>
        <label>Nome do consultório<input required value={fields.clinicName} onChange={update('clinicName')} /></label>
      </>}
      {view !== 'reset' && <label>E-mail<input required type="email" autoComplete="email" value={fields.email} onChange={update('email')} /></label>}
      {view !== 'forgot' && <label>{view === 'reset' ? 'Nova senha' : 'Senha'}<input required minLength={8} type="password" autoComplete={view === 'reset' ? 'new-password' : view === 'login' ? 'current-password' : 'new-password'} value={fields.password} onChange={update('password')} /></label>}
      <button className="auth-primary" disabled={busy}>{busy ? 'Aguarde…' : view === 'forgot' ? 'Enviar instruções' : view === 'reset' ? 'Salvar nova senha' : view === 'register' ? 'Criar conta' : 'Entrar'}</button>
    </form>
    {notice && <p className="auth-notice" role="status">{notice}</p>}
    <div className="auth-links">{view === 'login' && <><button onClick={() => setView('forgot')}>Esqueci minha senha</button><button onClick={() => setView('register')}>Criar conta profissional</button></>}{view !== 'login' && view !== 'reset' && <button onClick={() => setView('login')}>Voltar para entrar</button>}{view === 'reset' && <button onClick={() => setView('login')}>Voltar para entrar</button>}</div>
    <p className="auth-footnote">Pacientes acessam o SOMACS por convite enviado pelo consultório.</p>
  </section></main>
}

function AccountHome({ user, profile, memberships, patientGrants, notice, mustSetPassword, onPasswordSaved, onRefresh }: { user: User; profile: UserProfile | null; memberships: ClinicMembership[]; patientGrants: PatientGrant[]; notice: string; mustSetPassword: boolean; onPasswordSaved: () => void; onRefresh: () => void }) {
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteName, setInviteName] = useState('')
  const [selectedClinicId, setSelectedClinicId] = useState(memberships[0]?.clinic_id ?? '')
  const [message, setMessage] = useState(notice)
  const [busy, setBusy] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  async function saveNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setBusy(false)
    if (error) setMessage('Não foi possível salvar a senha. Use ao menos 8 caracteres e tente novamente.')
    else { setMessage('Senha cadastrada. Você poderá entrar com ela nas próximas vezes.'); setNewPassword(''); onPasswordSaved() }
  }
  const nutritionist = memberships.length > 0
  async function invitePatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setMessage('')
    const { error } = await supabase.functions.invoke('create-patient-invite', { body: { clinic_id: selectedClinicId, email: inviteEmail.trim(), display_name: inviteName.trim() } })
    setBusy(false)
    if (error) setMessage('O convite não foi enviado. Confirme a configuração de e-mail e tente novamente.')
    else { setMessage(`Convite enviado para ${inviteEmail.trim()}.`); setInviteEmail(''); setInviteName('') }
  }
  async function signOut() { if (supabase) await supabase.auth.signOut() }
  return <main className="account-page"><header className="account-header"><div className="auth-brand">SOMACS<span>.</span></div><button className="auth-secondary" onClick={() => void signOut()}>Sair</button></header>
    <section className="account-card"><p className="auth-kicker">CONTA AUTENTICADA</p><h1>Olá, {profile?.display_name || user.email}</h1><p className="auth-intro">{profile ? 'Sua sessão está ativa e os vínculos foram carregados com as permissões da conta.' : 'Sua conta está confirmada. Estamos concluindo seu cadastro.'}</p>
      {message && <p className="auth-notice" role="status">{message}</p>}
      {mustSetPassword && <form className="auth-form invite-form" onSubmit={saveNewPassword}><h2>Crie sua senha</h2><p>Defina uma senha para entrar novamente sem usar o link do convite.</p><label>Nova senha<input required minLength={8} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label><button className="auth-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar senha'}</button></form>}
      {nutritionist && <><h2>Seus consultórios</h2><ul className="account-list">{memberships.map((item) => <li key={item.clinic_id}><strong>{item.clinics.name}</strong><span>{roleName(item.role)}</span></li>)}</ul><form className="auth-form invite-form" onSubmit={invitePatient}><h2>Convidar paciente</h2><p>O convite é individual, expira em uma hora e só pode ser aceito com o e-mail convidado.</p>{memberships.length > 1 && <label>Consultório<select required value={selectedClinicId} onChange={(event) => setSelectedClinicId(event.target.value)}>{memberships.map((item) => <option key={item.clinic_id} value={item.clinic_id}>{item.clinics.name}</option>)}</select></label>}<label>Nome do paciente<input required value={inviteName} onChange={(event) => setInviteName(event.target.value)} /></label><label>E-mail do paciente<input required type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} /></label><button className="auth-primary" disabled={busy}>{busy ? 'Enviando…' : 'Enviar convite'}</button></form></>}
      {patientGrants.length > 0 && <section><h2>Seu acesso de paciente</h2><p>Você tem {patientGrants.length} vínculo(s) ativo(s) com consultório. Os dados clínicos serão disponibilizados nas próximas etapas.</p></section>}
      {!nutritionist && patientGrants.length === 0 && <section className="account-empty"><h2>Nenhum vínculo ativo</h2><p>Peça ao consultório para enviar um convite para este mesmo e-mail ({user.email}).</p><button className="auth-secondary" onClick={onRefresh}>Atualizar acesso</button></section>}
      <p className="auth-footnote">Esta área confirma autenticação e permissões. Os módulos clínicos compartilhados serão conectados em etapas próprias.</p>
    </section></main>
}

function roleName(role: ClinicMembership['role']) { return role === 'owner' ? 'Responsável' : role === 'nutritionist' ? 'Nutricionista' : 'Equipe' }
function authError(error: unknown) {
  const message = error instanceof Error ? error.message : 'Tente novamente.'
  if (/invalid login credentials/i.test(message)) return 'E-mail ou senha incorretos.'
  if (/email not confirmed/i.test(message)) return 'Confirme seu e-mail pelo link enviado antes de entrar.'
  if (/user already registered/i.test(message)) return 'Este e-mail já tem conta. Entre ou recupere a senha.'
  return 'Não foi possível concluir. Verifique os dados e tente novamente.'
}
