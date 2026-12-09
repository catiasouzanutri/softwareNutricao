# softwareNutricao

Este repositório preserva o aplicativo SOMACS já existente e documenta a proposta da sua evolução para uma plataforma SaaS de nutrição, com um único sistema e áreas diferentes para nutricionista e paciente.

## Situação atual

A aplicação está em `somacs-app/`. Ela usa React, TypeScript e Vite, guarda os dados da experiência local no `localStorage` do navegador e contém planos alimentares, pacientes, histórico, evolução e registros de treino. A Etapa 1 acrescenta identidade visual e navegação demonstrativa, sem remover esses recursos. A Etapa 2 prepara cadastro, sessão, convites e políticas Supabase; para ativá-los ainda é necessário configurar um projeto e as chaves locais.

## Direção proposta

O nome de trabalho da nova plataforma é **NutriPulse**, configurável para manter a marca SOMACS. A arquitetura usa Supabase Auth, PostgreSQL e RLS para separar dados por clínica e limitar o acesso do paciente ao vínculo autorizado. O roteiro e os limites da fatia inicial de autenticação estão em [`docs/etapa-2.md`](docs/etapa-2.md). Os módulos clínicos locais ainda não sincronizam com o banco.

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
- **Etapa 2 — autenticação e permissões:** preparada localmente; requer configuração e implantação Supabase antes de uso real. Consulte [`docs/etapa-2.md`](docs/etapa-2.md).
- **Etapa 3 em diante:** não iniciadas.
