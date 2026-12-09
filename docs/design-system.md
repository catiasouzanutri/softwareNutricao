# Design system "Jabuticaba"

Identidade visual do NutriPulse, aplicada a todo o app (área profissional, área do paciente, login, PDF e impressão).

## Princípios
- Nada de visual padrão: paleta, fontes e componentes próprios.
- Os macronutrientes têm cores fixas em todas as telas.
- O prato (`Plate.tsx`) é o gráfico principal; as porcentagens dos macros sempre somam 100 (arredondamento por maiores restos em `macros.ts`).
- Celular primeiro: barra de navegação inferior, sem botão flutuante; testado de 320 px a 1440 px.
- Respeita `prefers-reduced-motion`.

## Visual suave
- Superfícies claras e tons pastel; cor forte só em ações principais e nos macros.
- Cantos (`--radius`, `--radius-s`), sombras (`--shadow`, `--shadow-float`) vêm dos tokens em `index.css`.
- Botões e abas em cápsula; títulos com peso 700.

## Tipografia
- **Bitter** (títulos) e **Fira Sans** (texto), ambas OFL, hospedadas localmente em `somacs-app/src/assets/fonts/` (woff2). Nada é carregado de CDN.

## Onde mexer
| Arquivo | O que controla |
|---|---|
| `src/index.css` | tokens (cores, espaços, raios), `@font-face`, base dos campos |
| `src/nutripulse.css` | estrutura do app, botões, toalha/prato, refeições do dia |
| `src/App.css` | editor de plano, histórico, acompanhamento, agenda |
| `src/patients/patients.css` | módulo de pacientes |
| `src/auth/auth.css` | login e cadastro |
| `src/theme.css` | só estilos de impressão |
| `src/planPdf.ts` | cores do PDF do plano |

## Pendências
- Nome do produto: menu usa NutriPulse, enquanto login, PDF, backup e impressão ainda dizem SOMACS.
- Revisar visual do login, PDF e impressão em dispositivo real.
