# Etapa 1 — identidade visual e navegação

**Estado:** concluída localmente em 9 de dezembro de 2026. Nenhuma alteração foi commitada.

## O que foi implementado

- Marca NutriPulse configurável, fonte Inter, paleta clara de Health-Tech e ícones Lucide.
- Painel demonstrativo do profissional com resumo e gráfico fictícios identificados como demonstração.
- Área demonstrativa do paciente, com entrada para os conteúdos que serão compartilhados futuramente.
- Navegação lateral em telas largas e barra inferior com menu adicional em telas pequenas.
- Ações rápidas e adaptação visual para celular.
- Preservação das telas e dados locais de pacientes, planos, versões, evolução e backup JSON do SOMACS.
- Arquivos de identidade PWA atualizados para NutriPulse.

## Limites desta etapa

A troca entre os ambientes é somente uma demonstração visual. Não existe login, vínculo real entre paciente e profissional, controle de permissão ou sincronização. Os indicadores do painel e os perfis nominados como demonstração são fictícios. Os recursos antigos do SOMACS continuam funcionando localmente no navegador que os guarda.

Nenhuma integração Supabase, tabela, política de acesso, nova prescrição, aconselhamento automático ou módulo financeiro foi criada. A próxima etapa requer autorização antes de começar.

## Verificação realizada

- `npm run build` concluiu com sucesso.
- Navegação profissional/paciente e acesso à evolução conferidos em viewport de 390 × 844 px.
- A compilação informa um aviso de pacote JavaScript acima de 500 kB; não impede execução.

## Executar

No terminal, a partir da pasta `somacs-app`:

```bash
npm install
npm run dev
```

Abra o endereço local informado pelo Vite, normalmente `http://localhost:5173/`.
