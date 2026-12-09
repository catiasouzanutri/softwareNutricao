# Etapa 3: cadastro e prontuário do paciente

**Estado:** funciona no modo local. A versão com login (Supabase) está escrita e o banco foi testado em PostgreSQL 16 com um esquema `auth`/`storage` simulado. Ainda não rodou em um projeto Supabase real.

## O que existe

- Cadastro com os 16 campos pedidos. Só o nome é obrigatório.
- Lista com busca por nome, e-mail ou telefone, separada em ativos e arquivados.
- Ficha com linha do tempo, dados cadastrais, histórico clínico, avaliações, planos, consultas, evolução, diário, metas, documentos e privacidade.
- Arquivar e reativar. O app não apaga fichas.
- Exportar em HTML (ler ou imprimir) e JSON (outro sistema).
- Convite por e-mail que une a conta à ficha existente.
- Registro de finalidade, base legal, prova e revogação (LGPD).

O código fica em `somacs-app/src/patients/`. `model.ts` define os campos e o contrato `PatientActions`; `localPatients.ts` e `cloudPatients.ts` são as duas implementações.

## Onde os dados ficam

| | Modo local | Com login |
| --- | --- | --- |
| Cadastro e registros | `localStorage` | `clinic_patients`, `patient_clinical_records` e tabelas `patient_*` |
| Documentos | IndexedDB, até 10 MB cada, incluídos no backup | Bucket privado `patient-documents` |
| Planos alimentares | Sim | Ainda não (etapa de dietas) |
| Remover um registro | Apaga o conteúdo e registra a remoção | Oculta, mantém guardado e registra a remoção |

Os dados do modo local não são enviados para o Supabase automaticamente.

## Convite sem duplicar

1. A função `create-patient-invite` recebe só o consultório e a ficha. Nome e e-mail vêm do cadastro, e ela não cria fichas.
2. Quem não tem conta recebe um convite. Quem já tem recebe um link de entrada.
3. `accept_patient_invitation` confere e-mail confirmado, prazo e ficha ativa, e preenche `patient_user_id` na ficha existente.
4. Um índice único impede duas fichas com o mesmo e-mail no consultório. Trocar o e-mail cancela convites pendentes.

Correção da Etapa 2: o cliente usa PKCE, que recusa o formato de link dos convites. Agora `src/lib/supabase.ts` trata links com `invite_id`.

## Quem vê o quê

- `owner` e `nutritionist`: ficha completa do próprio consultório.
- `assistant`: pelo banco, só dados cadastrais. A tela de prontuário não abre.
- Paciente: os próprios dados cadastrais e registros de privacidade. Não lê dados clínicos nem a trilha.
- A trilha (`patient_events`) guarda nomes de campos alterados, nunca o conteúdo.

## LGPD: revisar antes de usar com pacientes reais

As bases sugeridas são ponto de partida, não parecer jurídico.

- **Tutela da saúde** vale apenas para procedimento de profissional ou serviço de saúde ([LGPD, art. 11, II, f](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)). Em atendimento feito por estudante, confirmar com a supervisão.
- Consentimento é por finalidade, revogável, e a prova cabe ao consultório (art. 8º).
- Para crianças, o consentimento é do pai, da mãe ou do responsável (art. 14).
- A [Lei 13.787/2018](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13787.htm) prevê guarda mínima de 20 anos para prontuários em papel e digitalizados. Por isso há arquivamento em vez de exclusão. Confirmar a regra aplicável à nutrição.
- Faltam: texto do termo e do aviso de privacidade, fluxo de eliminação a pedido e revisão jurídica.

## Para ativar

Depois dos passos de `etapa-2.md`: `supabase db push`, `supabase functions deploy create-patient-invite` e `supabase test db`.
