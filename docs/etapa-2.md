# Etapa 2 — autenticação e permissões

**Estado:** implementação local preparada em 9 de dezembro de 2026. As telas e a migração estão no repositório, mas ainda não foram conectadas a um projeto Supabase real. Não foi criada conta, chave ou envio de e-mail real. Não avancei para a Etapa 3.

## O que entrou no código

- Cliente oficial Supabase JS com sessão persistente, atualização de token, detecção de link e fluxo PKCE.
- Cadastro profissional com nome, e-mail, senha, telefone, CRN, nome profissional e consultório; requer confirmação de e-mail.
- Entrada, recuperação de senha, redefinição e encerramento de sessão.
- Depois do cadastro, uma única transação SQL cria perfil, clínica e vínculo `owner`. O papel não é escolhido na interface nem lido dos metadados editáveis.
- Tabelas de clínicas, membros, fichas, convites e concessões individuais de acesso.
- Convite de paciente enviado por Supabase Auth, escopado ao consultório do profissional e válido por uma hora. A aceitação exige sessão com e-mail confirmado igual ao e-mail convidado.
- RLS ativada nas tabelas e políticas de leitura por conta, clínica e vínculo. O navegador não tem permissão de incluir ou alterar papéis, clínicas, fichas, convites ou concessões.
- Testes pgTAP planejados em `supabase/tests/rls.test.sql`, incluindo tentativas de ler dados de outra clínica e de atribuir papel pelo cliente.
- Quando as credenciais Supabase estão ausentes, a Etapa 1 local continua abrindo. Quando estão configuradas, a entrada usa uma área autenticada própria e não carrega os dados legados do `localStorage`.

## Configuração necessária para ativar

1. Crie um projeto Supabase e confirme que as opções de autenticação por e-mail estão habilitadas. Configure confirmação de e-mail e recuperação de senha.
2. No Auth → URL Configuration, adicione como permitidos o endereço local `http://localhost:5175/**` e o endereço HTTPS futuro do app. O link do convite e os links de confirmação precisam apontar para esses endereços.
3. Copie `somacs-app/.env.example` para `somacs-app/.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com URL e chave pública/anon do projeto. Não coloque a chave `service_role` nesse arquivo.
4. Instale a Supabase CLI e aplique a migração: `supabase link --project-ref SEU_REF` e depois `supabase db push` a partir da pasta do repositório.
5. Defina os segredos de Edge Function no projeto: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_REDIRECT_URL` e `APP_ALLOWED_ORIGINS`. Os domínios da lista de origens devem corresponder exatamente ao endereço servido. A chave `service_role` fica somente nos secrets do Supabase.
6. Publique `create-patient-invite` com `supabase functions deploy create-patient-invite`.
7. Configure SMTP próprio antes de convidar pacientes em uso real. O envio depende das configurações de Auth/SMTP e dos modelos de e-mail do projeto.
8. Rode `supabase test db` para executar o arquivo pgTAP. Isso precisa ser feito após instalar a CLI; o teste local também usa Docker.

Enquanto não houver essas configurações, o cadastro e os convites não poderão ser usados. O Supabase não foi configurado nesta máquina e este código não sincroniza os pacientes, planos ou evolução que hoje ficam no `localStorage`.

## Decisões de segurança

- `profiles` não tem campo de papel. O acesso profissional vem de `clinic_members`; o acesso paciente vem de `patient_access_grants`.
- A Edge Function de convite exige JWT válido, e-mail confirmado e papel de owner/nutricionista no consultório indicado. Ela usa a chave administrativa só no servidor, valida origem e cria convite por e-mail.
- A aceitação e o cadastro inicial são funções SQL transacionais com `SECURITY DEFINER`, `search_path` vazio, `auth.uid()` obrigatório, e execução revogada para `anon`/`public`. A função de paciente confere e-mail confirmado, e-mail da sessão, convite pendente, validade e id antes de criar o vínculo.
- Todas as tabelas expostas têm RLS e grants de somente leitura para a sessão comum. As funções privilegiadas são os únicos caminhos de escrita inicial.
- Os recursos clínicos continuam locais e demonstrativos; não devem ser usados para guardar dados reais sincronizados até as etapas de migração, consentimento, retenção e revisão de privacidade.

## Limitações desta fatia

- Nenhuma URL/chave Supabase foi fornecida, então migrations, e-mail, sessão e testes de isolamento não foram executados contra um banco real.
- A função de convite usa o serviço de e-mail do Supabase Auth. O comportamento final de entrega depende de SMTP, modelo do e-mail e allowlist do projeto.
- Convite para um e-mail que já possui conta Supabase requer um fluxo de vinculação/reenvio adicional; a função atual trata erro sem criar acesso parcial.
- A tela após login é de conta/vínculo. Ainda não contém plano alimentar, evolução, agenda ou dados clínicos sincronizados.
- A troca de senha usa o fluxo de recuperação do Supabase; depois de aceitar o convite, a tela pede que o paciente defina senha para os próximos acessos.
- As políticas RLS protegem as tabelas criadas nesta etapa; os recursos antigos em `localStorage` ainda não participam desse modelo.

## Verificações locais

`npm run build` e `npm run lint` devem ser executados a cada alteração. Os testes `supabase/tests/rls.test.sql` só rodam com a Supabase CLI e o ambiente PostgreSQL local.
