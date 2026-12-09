# softwareNutricao

Este repositório preserva o aplicativo SOMACS já existente e documenta a proposta da sua evolução para uma plataforma SaaS de nutrição, com um único sistema e áreas diferentes para nutricionista e paciente.

## Situação atual

A aplicação que já existe está em `somacs-app/`. Ela usa React, TypeScript e Vite, guarda os dados no `localStorage` do navegador e contém planos alimentares, pacientes, histórico, evolução e registros de treino. **A Etapa 0 não alterou essas funcionalidades.** Ainda não há autenticação nem conexão com Supabase.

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

## Etapas

- **Etapa 0 — arquitetura e planejamento:** documentada; aguarda autorização para começar a Etapa 1.
- **Etapa 1 em diante:** ainda não iniciadas.
