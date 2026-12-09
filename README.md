# softwareNutricao

Este repositório preserva o aplicativo SOMACS já existente e documenta a proposta da sua evolução para uma plataforma SaaS de nutrição, com um único sistema e áreas diferentes para nutricionista e paciente.

## Situação atual

A aplicação está em `somacs-app/`. Ela usa React, TypeScript e Vite, guarda os dados existentes no `localStorage` do navegador e contém planos alimentares, pacientes, histórico, evolução e registros de treino. A Etapa 1 acrescenta a identidade visual NutriPulse e a navegação demonstrativa por perfil sem remover esses recursos. Ainda não há autenticação nem conexão com Supabase.

## Direção proposta

O nome de trabalho da nova plataforma é **NutriPulse**, configurável para manter a marca SOMACS. A arquitetura planejada usa Supabase Auth, PostgreSQL e RLS para separar os dados de cada clínica e permitir que pacientes tenham acesso somente ao conteúdo publicado para eles. Nenhuma tabela, política ou tela SaaS foi implementada ainda.

Leia primeiro [`docs/arquitetura-e-plano.md`](docs/arquitetura-e-plano.md). O documento de visão anterior foi preservado em [`docs/SOMACS-PROJETO-original.md`](docs/SOMACS-PROJETO-original.md).

## Executar a aplicação SOMACS existente

Requer Node.js e npm instalados. No terminal:

```bash
cd somacs-app
npm install
npm run dev
```

O Vite mostra o endereço local para abrir no navegador. Os dados desta versão ficam naquele navegador; não sincronizam entre dispositivos.

## Integração com Google Agenda

A área Agenda lista e cria eventos no calendário principal do Google depois da configuração OAuth. Siga [`docs/google-agenda.md`](docs/google-agenda.md). A integração requer um ID de cliente OAuth próprio; o token é temporário e fica só na memória do navegador.

## Etapas

- **Etapa 0 — arquitetura e planejamento:** documentada em [`docs/arquitetura-e-plano.md`](docs/arquitetura-e-plano.md).
- **Etapa 1 — identidade visual e navegação:** implementada como interface demonstrativa. Detalhes e limites em [`docs/etapa-1.md`](docs/etapa-1.md).
- **Etapa 2 em diante:** não iniciadas; exigem nova autorização.
