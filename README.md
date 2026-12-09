# SOMACS

Aplicativo web responsivo para organizar planos alimentares e acompanhar informações de pacientes. **NutriPulse** é o nome de trabalho da futura plataforma; SOMACS continua sendo a marca usada no projeto.

Este README é o guia principal para entender o estado do código, executar o app, conhecer as regras de acesso e preparar um deploy. A documentação detalhada de cada etapa está na pasta [`docs/`](docs/).

## Estado do projeto

| Parte | Estado | O que significa hoje |
| --- | --- | --- |
| Etapa 0 — arquitetura | Documentada | Proposta para evoluir o SOMACS para um sistema único com áreas profissional e paciente. |
| Etapa 1 — interface | Implementada | Navegação, demonstrações visuais e recursos locais existentes foram preservados. Os dados de exemplo são fictícios. |
| Etapa 2 — contas e permissões | Código preparado | Há telas de acesso, migração PostgreSQL/RLS, cadastro profissional e convite de paciente. Falta configurar um projeto Supabase e validar o fluxo nele. |
| Etapa 3 — cadastro e prontuário | Funciona no modo local; versão com login preparada | Ficha completa, linha do tempo, documentos, convite e registros LGPD. Falta validar em um projeto Supabase. Veja [`docs/etapa-3.md`](docs/etapa-3.md). |
| Redesign da interface | Pronto | Identidade "Jabuticaba": cores, fontes locais e prato de macros. Veja [`docs/design-system.md`](docs/design-system.md). |
| Etapa 4 em diante | Não iniciadas | Dietas, agenda e financeiro ainda não foram migrados para um banco compartilhado. |
| Google Agenda | Integração no código | Lê os próximos 30 dias e cria eventos depois de configurar o OAuth Client ID próprio do SOMACS. |

**Não há ainda uma instância Supabase conectada nem um site publicado.** Sem as chaves Supabase, o app abre no modo local da Etapa 1. Nesse modo os dados ficam no `localStorage` daquele navegador e não sincronizam entre aparelhos. Com as duas chaves Supabase configuradas, a entrada passa à área autenticada da Etapa 2; os registros locais antigos não são carregados nessa área.

Não use dados reais de saúde até terminar a configuração, testar as permissões no banco e revisar privacidade, retenção e textos legais.

## Arquitetura

É um único app web/PWA. O ponto de entrada escolhe o modo local ou o ambiente autenticado conforme a configuração Supabase. O Google Agenda é uma integração separada e recebe autorização própria.

```mermaid
flowchart LR
  pessoa[Celular ou computador] --> app[React + TypeScript + Vite]
  app --> escolha{Chaves Supabase configuradas?}
  escolha -->|Não| local[Modo local da Etapa 1]
  local --> ls[(localStorage do navegador)]
  escolha -->|Sim| auth[Área autenticada da Etapa 2]
  auth --> supaauth[Supabase Auth<br/>sessão PKCE]
  auth --> api[Supabase Data API]
  api --> rls[Políticas RLS]
  rls --> pg[(PostgreSQL)]
  auth --> edge[Edge Function<br/>convite de paciente]
  edge --> pg
  edge --> email[Supabase Auth<br/>e-mail de convite]
  app --> oauth[Google OAuth no navegador]
  oauth --> gcal[Google Calendar API]
```

### Fluxos atuais

- **Modo local:** pacientes, planos, evolução e registros continuam usando o armazenamento local já existente. Use a exportação JSON nas Configurações para guardar uma cópia.
- **Modo autenticado:** cadastro/login é atendido pelo Supabase Auth. As tabelas da Etapa 2 separam os dados por consultório e conferem acesso no PostgreSQL com RLS.
- **Convite:** o profissional autenticado chama uma Edge Function; ela confirma o vínculo do profissional com o consultório e envia um convite por e-mail. O paciente precisa entrar com o mesmo e-mail confirmado para aceitar.
- **Agenda Google:** o app solicita um token OAuth temporário e chama a API do Google diretamente do navegador. O token não é compartilhado com o Supabase nem guardado no `localStorage`.

### Tabelas existentes na migração da Etapa 2

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : possui
  CLINICS ||--o{ CLINIC_MEMBERS : inclui
  AUTH_USERS ||--o{ CLINIC_MEMBERS : participa
  CLINICS ||--o{ CLINIC_PATIENTS : atende
  AUTH_USERS o|--o{ CLINIC_PATIENTS : vincula
  CLINIC_PATIENTS ||--o{ PATIENT_INVITATIONS : recebe
  CLINICS ||--o{ PATIENT_INVITATIONS : envia
  CLINIC_PATIENTS ||--o{ PATIENT_ACCESS_GRANTS : autoriza
  AUTH_USERS ||--o{ PATIENT_ACCESS_GRANTS : acessa
```

Essas seis tabelas estão na migração [`supabase/migrations/202612090001_etapa2_auth.sql`](supabase/migrations/202612090001_etapa2_auth.sql). A Etapa 3 acrescenta o prontuário em [`202612100001_etapa3_prontuario.sql`](supabase/migrations/202612100001_etapa3_prontuario.sql). Tabelas de planos sincronizados, agenda interna, financeiro e assinaturas ainda **não** foram criadas.

## Regras de negócio e acesso

### Profissional e consultório

1. O cadastro profissional pede nome, e-mail, senha, telefone, CRN, nome profissional e nome do consultório. A confirmação do e-mail é necessária.
2. Ao concluir o cadastro, uma função SQL cria o perfil, um consultório e o vínculo `owner` na mesma transação.
3. A pessoa pode iniciar o próprio consultório; isso não permite que se promova a um papel em um consultório existente.
4. Os papéis disponíveis no modelo são `owner`, `nutritionist` e `assistant`. Um papel exibido pela interface não é, sozinho, permissão.

### Paciente e convite

1. O profissional com papel `owner` ou `nutritionist` convida o paciente para um consultório específico.
2. O convite é vinculado a uma ficha daquele consultório, expira em uma hora e só é aceito por uma conta com e-mail confirmado igual ao destinatário.
3. Aceitar cria um vínculo explícito (`patient_access_grants`) entre a conta e aquela ficha. O paciente não recebe acesso a fichas de outros consultórios.
4. O profissional só consulta os registros do consultório em que tem vínculo ativo. O paciente só pode consultar registros ligados à própria conta e ao vínculo concedido.
5. Convite para um e-mail que já tenha uma conta Supabase exige um fluxo adicional de vinculação/reenvio; esse caso ainda não é atendido.

### Segurança das permissões

- O PostgreSQL com Row Level Security (RLS) é a barreira real de leitura. Ocultar uma tela ou botão no React não é controle de acesso.
- `profiles` não contém papel. Os papéis profissionais vêm de `clinic_members`; o acesso de paciente vem de `patient_access_grants`.
- As tabelas da Etapa 2 concedem leitura às sessões comuns e não concedem gravação direta pelo navegador. Cadastro/vínculo usa funções SQL estreitas; envio de convite usa Edge Function.
- A chave pública Supabase pode ser usada no navegador com RLS ativada. Chave `service_role`/secret nunca deve estar em `VITE_*`, `.env.local` do app ou código publicado.
- O modo local antigo não tem autenticação nem isolamento entre contas; não deve ser tratado como prontuário sincronizado.

## Tecnologias e pastas

- **Frontend:** React, TypeScript, Vite, CSS, Lucide e Recharts.
- **Autenticação e banco preparados:** Supabase Auth, PostgreSQL, RLS e Edge Functions.
- **PWA:** manifest e service worker para o shell do app. O service worker não deve armazenar respostas autenticadas ou prontuários.
- **Google Agenda:** Google Identity Services e Google Calendar API.

```text
.
├── README.md
├── docs/
│   ├── SOMACS-PROJETO-original.md  # visão/requisitos preservados
│   ├── arquitetura-e-plano.md      # arquitetura e decisões
│   ├── etapa-1.md                  # interface e navegação
│   ├── etapa-2.md                  # autenticação e configuração Supabase
│   └── google-agenda.md            # OAuth e Google Agenda
├── somacs-app/
│   ├── src/App.tsx                 # app local legado
│   ├── src/auth/                   # entrada e área de conta autenticada
│   ├── src/components/             # telas e componentes
│   ├── src/lib/supabase.ts         # cliente Supabase público
│   ├── src/googleCalendar.ts       # integração Google Agenda
│   └── .env.example                # nomes das variáveis, sem valores
└── supabase/
    ├── migrations/                 # schema, funções e políticas RLS
    ├── functions/                  # Edge Functions
    └── tests/                      # testes pgTAP de isolamento
```

## Executar localmente

Você precisa de Node.js e npm. No Terminal, na pasta do repositório:

```bash
cd somacs-app
npm install
npm run dev
```

Abra **http://localhost:5175**. O Vite está configurado para usar essa porta fixa. Se ela estiver ocupada, feche o outro servidor SOMACS antes de iniciar.

Outros comandos disponíveis dentro de `somacs-app`:

```bash
npm run build    # valida TypeScript e gera os arquivos do site em dist/
npm run lint     # verifica estilo e erros comuns no código
npm run preview  # serve localmente a última build de produção
```

### Configuração local de serviços externos

Para trabalhar com variáveis locais, copie o exemplo:

```bash
cd somacs-app
cp .env.example .env.local
```

Edite `.env.local` no editor de texto. Ele é ignorado pelo Git.

```env
VITE_GOOGLE_CLIENT_ID=
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Deixe as duas variáveis Supabase vazias para continuar no modo local. Para entrar no ambiente autenticado, preencha URL e chave pública `anon`/publishable do seu projeto. Variáveis iniciadas com `VITE_` são incluídas no JavaScript do navegador; coloque nelas somente valores próprios para uso público.

## Publicar o backend Supabase

Esta etapa exige uma conta Supabase e um projeto criado por você. O repositório ainda não tem URL, chaves, domínio ou projeto Supabase associado.

1. Crie um projeto Supabase. Em Auth, habilite confirmação por e-mail e configure URL do site e URLs de redirecionamento. No desenvolvimento local, permita `http://localhost:5175/**`; depois adicione o domínio HTTPS publicado.
2. Instale a [Supabase CLI](https://supabase.com/docs/guides/cli) e o Docker Desktop (necessário para testes locais de banco). Faça login e vincule o projeto, usando o ref exibido no Dashboard:

   ```bash
   supabase login
   supabase link SEU_PROJECT_REF
   ```

3. Da raiz do repositório, envie a migração:

   ```bash
   supabase db push --remote
   ```

4. Configure no Supabase os segredos `APP_REDIRECT_URL` e `APP_ALLOWED_ORIGINS`. Para usar um projeto de desenvolvimento com o Vite local, use `http://localhost:5175`. Para o projeto de produção, use o domínio HTTPS publicado. Em ambos, a origem deve ser exata, sem caminho ou barra final. Exemplo de produção:

   ```bash
   supabase secrets set APP_REDIRECT_URL=https://SEU-DOMINIO APP_ALLOWED_ORIGINS=https://SEU-DOMINIO
   ```

   A Edge Function usa as variáveis Supabase fornecidas pelo ambiente de funções. Nunca grave chave administrativa no frontend ou no Git.

5. Publique a função de convite:

   ```bash
   supabase functions deploy create-patient-invite --remote
   ```

6. Configure SMTP próprio e os modelos de confirmação/convite antes de enviar e-mails a pacientes. Convites usam a URL `APP_REDIRECT_URL` com o identificador do convite.
7. Para rodar os testes de isolamento, inicie o stack local com Docker e execute:

   ```bash
   supabase start
   supabase test db
   ```

   Os testes estão em [`supabase/tests/rls.test.sql`](supabase/tests/rls.test.sql). Eles foram escritos, mas ainda não foram executados neste ambiente porque a Supabase CLI e o Docker não estavam instalados.

## Publicar o site na Vercel

O app é um site estático Vite e pode ser publicado sem loja de aplicativos. Para uma primeira publicação simples:

1. Entre na Vercel e importe o repositório GitHub `catiasouzanutri/softwareNutricao`.
2. Defina **Root Directory** como `somacs-app`.
3. Confirme as configurações de build: comando `npm run build`, diretório de saída `dist/` e instalação `npm install` (a Vercel normalmente detecta essas opções pelo `package.json`).
4. Cadastre em Settings → Environment Variables os valores públicos:

   | Variável | Valor |
   | --- | --- |
   | `VITE_SUPABASE_URL` | URL do projeto Supabase |
   | `VITE_SUPABASE_ANON_KEY` | chave pública/anon do Supabase |
   | `VITE_GOOGLE_CLIENT_ID` | OAuth Client ID Web do Google, quando configurado |

   Não adicione `service_role`, chaves secret, tokens ou senhas à Vercel como variáveis `VITE_*`.

5. Faça o primeiro deploy. A Vercel entrega uma URL HTTPS. Adicione essa URL à configuração Auth do Supabase; no Google Cloud, adicione a origem HTTPS em Authorized JavaScript origins.
6. Atualize `APP_REDIRECT_URL` e `APP_ALLOWED_ORIGINS` no Supabase para o domínio final e publique novamente a Edge Function, se necessário.
7. Depois de conectar a branch `main`, commits enviados ao GitHub podem disparar novos deploys. Confirme no painel da Vercel qual branch está definida como produção.

Os nomes dos menus podem mudar. Veja as instruções oficiais de [build e diretório raiz na Vercel](https://vercel.com/docs/builds/configure-a-build) e [variáveis de ambiente](https://vercel.com/docs/environment-variables).

## Ativar Google Agenda

O acesso Google concedido ao ChatGPT é separado. Para que o site SOMACS acesse a agenda, configure o próprio OAuth Client ID do app conforme [`docs/google-agenda.md`](docs/google-agenda.md). O código solicita leitura e criação de eventos na agenda principal. No Vercel, preencha `VITE_GOOGLE_CLIENT_ID`; não coloque client secret no navegador.

## O que ainda não está pronto

- Não há sincronização no banco dos pacientes, planos alimentares, medidas, fotos ou registros de treino que existem no `localStorage`.
- A área autenticada da Etapa 2 é de conta e vínculo; ela ainda não exibe conteúdo clínico ou o portal completo do paciente.
- Agenda de consultas interna, prontuário compartilhado, permissões de equipe completas, financeiro, pacotes, assinaturas e cobrança não foram implementados.
- Não há fluxo de convite/revinculação para paciente que já tenha conta Supabase.
- A configuração de SMTP, OAuth Google, projeto Supabase e hospedagem é responsabilidade da configuração das contas externas; nada disso está provisionado pelo repositório.
- Testes de isolamento do banco estão escritos, mas dependem de CLI/Docker e um ambiente Supabase/PostgreSQL para execução.

## Privacidade e uso de dados

Informações sobre saúde são dados pessoais sensíveis. Antes de um piloto com pacientes, faça revisão de base legal, transparência, consentimento aplicável, contratos, retenção, exportação/eliminação e resposta a incidentes. Esta documentação e o código não são uma certificação de conformidade com a LGPD. Consulte assessoria qualificada. Referências: [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) e [ANPD — direitos dos titulares](https://www.gov.br/anpd/pt-br/canais_atendimento/cidadao-titular-de-dados/denuncia-peticao-de-titular-referente-lgpd).

## Documentos relacionados

- [Requisitos originais SOMACS](docs/SOMACS-PROJETO-original.md)
- [Arquitetura, banco e decisões](docs/arquitetura-e-plano.md)
- [Etapa 1 — interface](docs/etapa-1.md)
- [Etapa 2 — autenticação, RLS e configuração Supabase](docs/etapa-2.md)
- [Google Agenda — OAuth e configuração](docs/google-agenda.md)
- [Supabase — Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase — segredos para Edge Functions](https://supabase.com/docs/guides/functions/secrets)
