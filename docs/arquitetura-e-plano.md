# NutriPulse — arquitetura e plano (Etapa 0)

**Estado:** proposta técnica da Etapa 0, complementada pelas Etapas 1 e 2. Consulte [`etapa-1.md`](etapa-1.md) e [`etapa-2.md`](etapa-2.md) para o registro do que foi feito.

**Sequência de trabalho:** a execução segue as 12 etapas do documento de requisitos fornecido pela usuária. A Etapa 1 trata de identidade visual e navegação; a Etapa 2 adiciona a primeira fatia de autenticação e isolamento. O plano abaixo foi escrito antes dessa sequência estar definida; portanto, as atividades técnicas são dependências propostas, não uma renumeração oficial das etapas.

**Objetivo:** evoluir o SOMACS para uma plataforma SaaS de gestão nutricional. NutriPulse é o nome de trabalho; a marca deve ficar configurável para que SOMACS possa ser mantido. A aplicação atual foi preservada como ponto de partida.

## 1. Arquitetura geral

Será **um único aplicativo web/PWA**, com um único domínio, autenticação, PostgreSQL e sincronização. A interface e as permissões mudam conforme os vínculos da pessoa: nutricionista/equipe de clínica ou paciente. Não haverá dois aplicativos independentes nem um seletor de perfil que conceda permissões por conta própria.

```mermaid
flowchart TD
  B[Celular ou computador] --> UI[React + TypeScript + Vite]
  UI --> AUTH[Supabase Auth]
  UI --> API[Supabase Data API]
  API --> RLS[Políticas RLS no PostgreSQL]
  RLS --> DB[(PostgreSQL)]
  UI --> STORE[Storage privado]
  DB --> EDGE[Edge Functions / funções transacionais]
  EDGE --> DB
```

- **Frontend:** React, TypeScript e Vite. Tailwind pode ser introduzido por partes, sem reescrever o CSS da aplicação atual de uma vez. Lucide para ícones e Recharts para gráficos.
- **Backend:** Supabase Auth, PostgreSQL, Storage privado e Edge Functions quando uma ação exigir segredo ou transação confiável.
- **PWA:** manifest, instalação e cache do shell estático. O service worker nunca deve guardar respostas autenticadas, prontuários, PDF de paciente ou arquivos clínicos.
- **Validação:** Zod na entrada da interface; constraints, chaves estrangeiras e regras no banco como segunda camada.
- **Limite de confiança:** a interface melhora a experiência, mas não protege os dados sozinha. O PostgreSQL/RLS decide cada leitura ou escrita.

### Estado do código existente

`somacs-app/src/App.tsx` integra navegação e estado local; `storage.ts` usa `localStorage`; já existem componentes de pacientes, planos alimentares, histórico, evolução e treino. As Etapas 1 e 2 preservam esse modo local. Com Supabase configurado, o ponto de entrada mostra a nova área autenticada; os dados locais legados não são carregados nessa área. A futura migração deve levar uma função por vez ao banco, preservando o modo local e sua exportação JSON durante a transição.

## 2. Estrutura de pastas proposta

```text
somacs-app/
  src/
    app/                 # router, providers e guards por sessão/vínculo
    features/
      auth/              # entrar, recuperar acesso e convite
      professional/      # painel, agenda, pacientes, prontuário, pacotes e financeiro
      patient-portal/    # início, consultas e conteúdo publicado para o paciente
      settings/          # clínica, perfil e privacidade
    components/
      ui/                # componentes visuais reutilizáveis
      layout/            # sidebar desktop e navegação inferior mobile
    lib/
      supabase/          # cliente público, tipos e chamadas de dados
      validation/        # schemas Zod
    domain/              # tipos e regras puras, sem dependência de tela
    styles/
  public/                # ícones, manifest e assets do PWA
  supabase/
    migrations/          # SQL versionado: tabelas, índices, grants e RLS
    seed/                # dados apenas fictícios para desenvolvimento
    functions/           # operações confiáveis que não cabem no cliente
  docs/                  # arquitetura, decisões, segurança e operação
```

A estrutura é uma direção, não uma ordem para mover todos os arquivos agora. A migração começa com uma feature de ponta a ponta e mantém o app atual utilizável.

## 3. Modelo inicial do banco

Este modelo é a **arquitetura-alvo**. A primeira migração implementada criou apenas `profiles`, `clinics`, `clinic_members`, `clinic_patients`, `patient_invitations` e `patient_access_grants`; consultas, planos publicados, agenda, evolução clínica e financeiro ainda não estão no banco. Veja o inventário de tabelas atual no README.

Todas as tabelas do schema exposto terão RLS habilitada. Registros de clínica levam `clinic_id`; ações também guardam `created_by`/ator para auditoria. `profiles.id` referencia `auth.users.id`. Índices devem cobrir as colunas usadas por políticas e filtros, por exemplo `(clinic_id, patient_id)`, `clinic_id`, `patient_user_id` e datas.

| Tabela | Uso e campos principais |
| --- | --- |
| `profiles` | Nome de exibição e preferências da pessoa autenticada; `id = auth.uid()`. Sem dados clínicos. |
| `clinics` | Um tenant/consultório; titular, nome, fuso horário e estado. |
| `clinic_members` | Relação pessoa-clínica, papel `owner`, `nutritionist` ou `assistant`, situação e permissões. Única por `(clinic_id, user_id)`. |
| `clinic_patients` | Ficha daquele paciente dentro daquela clínica; pode ter `patient_user_id` nulo enquanto o convite não for aceito. A mesma pessoa em duas clínicas gera fichas isoladas. |
| `patient_access_grants` | Vínculo explícito entre uma ficha e a conta do paciente, com estado, escopos e revogação. |
| `appointments` | Horário, status, tipo e valores previstos; pertence à clínica e a uma ficha. |
| `consultations` | Evolução de atendimento: data, medidas, queixas/adesão, conduta e meta seguinte. Dados sensíveis; acesso restrito. |
| `packages` | Pacote vendido, quantidade de sessões, preço, validade e estado de pagamento. |
| `package_session_events` | Livro-razão de sessões adicionadas/consumidas/revertidas; evita saldo alterado sem histórico. Evento ligado a atendimento e idempotente. |
| `financial_entries` | Receitas/despesas, categoria, valores bruto/taxa/líquido, status e data. Visível somente à equipe autorizada. |
| `clinic_settings` | Fuso horário, custos e parâmetros financeiros da clínica. |
| `privacy_consents` | Finalidade e versão do aviso, titular, data, canal e eventual revogação. A base legal aplicável deve ser validada por assessoria. |
| `audit_logs` | Ator, clínica, ação, tabela/ID e data. Não guardar cópia integral de dados de saúde no log. |
| `subscriptions` | Futuro: plano, estado e identificador do provedor de cobrança. Webhooks devem atualizar isso no servidor, não pelo navegador. |

`clinic_members` dá a equipe; `patient_access_grants` dá a área do paciente. Um usuário pode ter mais de um vínculo e até atuar em papéis diferentes sem transformar um papel da interface em autorização. Uma ficha é sempre escopada a uma clínica para que uma clínica não leia notas ou dados financeiros de outra.

### Relações centrais

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : possui
  PROFILES ||--o{ CLINIC_MEMBERS : participa
  CLINICS ||--o{ CLINIC_MEMBERS : inclui
  CLINICS ||--o{ CLINIC_PATIENTS : atende
  PROFILES o|--o{ PATIENT_ACCESS_GRANTS : acessa
  CLINIC_PATIENTS ||--o{ PATIENT_ACCESS_GRANTS : autoriza
  CLINIC_PATIENTS ||--o{ APPOINTMENTS : agenda
  CLINIC_PATIENTS ||--o{ CONSULTATIONS : registra
  CLINIC_PATIENTS ||--o{ PACKAGES : compra
  PACKAGES ||--o{ PACKAGE_SESSION_EVENTS : contabiliza
  CLINICS ||--o{ FINANCIAL_ENTRIES : registra
  CLINICS ||--|| CLINIC_SETTINGS : configura
```

## 4. Relacionamento entre nutricionista e paciente

Cada clínica é o limite do tenant. Nutricionistas/equipe participam por `clinic_members`. A ficha de paciente pertence à clínica; a conta de paciente, quando criada, é vinculada por convite verificado e `patient_access_grants`. Um paciente ligado a duas clínicas não compartilha automaticamente prontuários, observações internas, agenda ou financeiro entre elas.

O paciente vê apenas o que aquela clínica publicar para a sua conta. Notas internas ficam em tabelas/colunas de equipe separadas do conteúdo publicado, evitando depender só de esconder campos na tela. Revogar o vínculo bloqueia novas leituras de imediato pelas políticas; processos de retenção/exclusão são tratados conforme a política definida pela clínica.

## 5. Autenticação e permissões

- **Nutricionista:** cadastro/entrada por e-mail; confirmação e recuperação de acesso; cria uma clínica e passa a ser `owner` dela.
- **Equipe:** convite por owner, com papel explícito e menor privilégio necessário.
- **Paciente:** convite pela clínica; aceita com e-mail verificado e fica ligado somente à sua ficha. Pode entrar no mesmo app e receber a área paciente.
- **Sessão:** Supabase Auth com tokens de curta duração e renovação da biblioteca oficial. Planejar bloqueio por inatividade (ex.: 30 min) na UI e avaliar os limites do plano Supabase para expiração no servidor; não prometer essa configuração no plano sem confirmá-la.
- **Papel não vem de campo editável pelo usuário.** Não usar `user_metadata` como fonte de autorização. Consultar memberships protegidas no banco.
- **RLS em toda tabela exposta:** equipe lê/escreve somente clínica da qual é membro; paciente lê somente linhas ligadas ao próprio `auth.uid()` e escopo publicado; financeiro é negado ao paciente. `service_role` nunca vai ao frontend.
- Criar helper policies/functions pequenas e testáveis, com `search_path` fixo quando forem funções privilegiadas. Acesso sem sessão é negado por padrão.

A navegação é uma só; as rotas são filtradas por sessão e vínculo. RLS permanece a barreira real, inclusive se alguém alterar manualmente a URL.

## 6. Navegação dos dois ambientes

### Área profissional

Sidebar no desktop e barra inferior no celular; dashboard **Hoje** é a entrada. Abas: Hoje, Agenda, Pacientes, Financeiro e Configurações. A ficha contém timeline clínica e resumo financeiro do paciente; atalhos para agendar, registrar consulta e abrir pacote. Ação `+` abre nova consulta, paciente ou despesa conforme permissão.

Dashboard relaciona agenda e números do mês; radar de retenção aponta pacientes sem retorno há 30/45 dias; ponto de equilíbrio é calculado com despesas registradas. Uma falta gera indicador de oportunidade perdida separado de despesa efetivamente paga.

### Área paciente

Mesmo domínio e autenticação, layout simples com letras maiores. Abas: Início, Agenda, Plano/Orientações publicados e Consultas liberadas. Não mostrar lista de pacientes, notas internas, custos, receitas, pacotes de outros pacientes ou controles da clínica. A área deve existir desde o primeiro roteamento arquitetural, mesmo que liberada gradualmente nas etapas.

## 7. Segurança, privacidade e LGPD

Dados referentes à saúde são dados pessoais sensíveis; o sistema deve coletar o mínimo necessário e tratar cada finalidade de forma explícita. O checkbox de consentimento não substitui a análise da base legal, transparência, retenção e responsabilidades de controlador/operador; validar os textos e processos com assessoria jurídica/privacidade antes de uso real.

- Ativar RLS e grants mínimos em toda tabela e bucket; criar políticas de leitura, inclusão, atualização e exclusão específicas por papel e tenant.
- Usar apenas URL do projeto e chave pública `anon` no browser; `service_role`, tokens de cobrança e segredos ficam em Edge Functions/secrets.
- Validar no cliente (Zod) e reforçar com constraints de banco. Renderizar texto como texto; não usar HTML não confiável.
- Storage de fotos/documentos privado, caminhos por clínica/ficha, validação de tipo e tamanho e URLs assinadas curtas.
- Não guardar conteúdo de API, PDF clínico ou prontuário no cache do service worker. Offline básico inicialmente limita-se ao shell; leitura offline de plano publicado só depois de definir armazenamento local protegido, expiração e bloqueio do dispositivo.
- Auditar ações clínicas sem duplicar dados clínicos nos logs; monitorar acesso e falhas RLS. Backups e restauração devem ser previstos antes de dados reais.
- Exportar apenas dados do titular e proteger o arquivo; anonimização/exclusão deve considerar dependências, trilha de auditoria e deveres legais de retenção antes de apagar.
- Plano de resposta a incidentes, contato de privacidade e avaliação de impacto entram antes do piloto com dados reais.

## 8. Próximas tarefas após a implementação inicial da Etapa 2

1. Conectar um projeto Supabase, configurar e-mail e URLs, aplicar a migração e publicar a Edge Function de convite; executar os testes RLS com dados fictícios.
2. Validar cadastro, confirmação, recuperação de senha, convite, expiração e isolamento com duas clínicas e mais de uma conta.
3. Migrar pacientes e consultas aos poucos, com transparência, revisão de privacidade e publicação explícita do conteúdo que o paciente pode ver.
4. Desenvolver planos, evolução, agenda interna e demais módulos em etapas; definir transações idempotentes para operações que alteram saldos ou sessões.
5. Planejar operação, segurança, resposta a incidentes e eventual comercialização apenas depois de validar um piloto.

Cada etapa funcional deve terminar com critérios de aceite, revisão de RLS e teste em celular antes da seguinte. Usar dados fictícios até a aprovação da segurança e dos textos de privacidade.

## Decisões técnicas registradas

| Decisão | Motivo | Consequência |
| --- | --- | --- |
| Um PWA, dois ambientes por vínculo | Um login e dados sincronizados sem duplicar produtos | Roteamento e permissão vêm de memberships/RLS, não de um modo visual sozinho |
| Tenant inicial é clínica | Permite equipe e assinatura futura | Linhas clínicas levam `clinic_id`; políticas consultam membership |
| Ficha separada por clínica | Evita vazamento de nota entre profissionais | Mesmo paciente pode ter uma ficha isolada em cada clínica |
| RLS é obrigatória, não opcional | O browser é cliente não confiável | Toda migração cria e verifica políticas antes de expor tabela |
| Ledger para sessões e transações | Evita saldo de pacote/faturamento duplicado ao repetir ação | Consulta concluída é operação atômica/idempotente no banco |
| Cache apenas do shell no início | Evita persistir dados de saúde num cache genérico | Offline de prontuário fica atrás de decisão explícita de proteção local |
| Migrar sem apagar o SOMACS atual | Mantém o que funciona e permite retorno | Features antigas migram em fatias; exportação/importação preservada |

## Referências técnicas e regulatórias

- [Supabase — Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase — Auth](https://supabase.com/docs/guides/auth)
- [Supabase — sessões e limites de sessão](https://supabase.com/docs/guides/auth/sessions)
- [LGPD — Lei nº 13.709/2018, texto compilado](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [ANPD — direitos de titulares e dados sensíveis](https://www.gov.br/anpd/pt-br/canais_atendimento/cidadao-titular-de-dados/denuncia-peticao-de-titular-referente-lgpd)

> Este documento é uma proposta de arquitetura, não uma certificação de conformidade legal ou de segurança. Antes de operar com pacientes reais, revisar base legal, contrato, consentimentos, retenção e resposta a incidentes com profissionais qualificados.
