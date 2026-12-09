# SOMACS --- Documento de visão e especificação inicial

**Nome do projeto:** SOMACS\
**Assinatura conceitual:** Health • Nutrition • Performance\
**Frase de marca provisória:** Seu corpo. Sua evolução.\
**Status:** descoberta e primeira versão (MVP)

## 1. Visão do produto

SOMACS será um aplicativo pessoal de acompanhamento integrado de
treinamento, nutrição e evolução física. A primeira versão será usada
pela própria criadora para organizar a rotina e acompanhar tendências ao
longo do tempo. A arquitetura deverá permitir, futuramente, suportar
múltiplos usuários e uma possível oferta comercial.

O aplicativo não deve ser apresentado apenas como ferramenta de
emagrecimento. Deve contemplar saúde, nutrição, movimento, desempenho e
consistência.

## 2. Público e uso inicial

-   **Uso inicial:** pessoal, por uma única usuária.
-   **Possibilidade futura:** produto comercial com perfis separados e
    dados privados por usuário.
-   **Plataforma desejada:** celular.
-   **Caminho inicial recomendado:** aplicação web responsiva e
    instalável (PWA), para validar o produto antes de avaliar publicação
    em lojas.

## 3. Identidade visual

Direção visual aprovada conceitualmente: - Editorial, elegante e
minimalista. - Paleta: areia, bege, off-white e marrom suave. -
Tipografia legível, refinada e discreta. - Evitar estética genérica de
academia ou foco exclusivo em emagrecimento.

Nome escolhido: **SOMACS**.

Assinatura e frase são provisórias e podem ser refinadas. Antes de uso
comercial, verificar disponibilidade de marca no INPI, domínio e redes
sociais.

## 4. Módulos planejados

### 4.1 Início

-   Resumo do dia.
-   Próximo treino ou treino do dia.
-   Resumo da alimentação.
-   Metas e registros pendentes.

### 4.2 Treinamento

-   Divisão semanal e grupos musculares.
-   Cadastro de exercícios.
-   Séries, repetições, carga e descanso.
-   Registro do desempenho por sessão.
-   Histórico e comparação com sessões anteriores.
-   Visualização da progressão de cargas.

### 4.3 Nutrição

-   Plano alimentar cadastrado pela usuária.
-   Refeições, alimentos, quantidades e horários.
-   Calorias e macronutrientes, quando os dados estiverem disponíveis.
-   Registro de adesão e observações.
-   Substituições alimentares cadastradas.
-   Não inventar valores nutricionais quando não houver fonte confiável
    ou informação cadastrada.

### 4.4 Evolução

-   Peso e medidas corporais com data.
-   Fotos de progresso, com privacidade e consentimento explícito.
-   Histórico visual e gráficos de tendências.
-   Comparação entre períodos escolhidos.
-   Não tratar fotos, peso ou medidas isoladamente como prova de ganho
    de massa muscular ou perda de gordura.

### 4.5 Rotina e recuperação

-   Sono.
-   Hidratação.
-   Descanso.
-   Percepção de energia, cansaço e recuperação.
-   Registro de hábitos como creatina, se a usuária optar por
    acompanhar.

### 4.6 Revisão quinzenal

A cada 15 dias, o app poderá organizar um relatório com: - Mudanças de
peso e medidas registradas. - Comparação de fotos, se a usuária tiver
optado por incluí-las. - Tendência das cargas e repetições. - Frequência
de treinos realizados. - Adesão alimentar registrada. - Sono, cansaço e
recuperação autorrelatados. - Pontos que merecem atenção e perguntas
para discutir com o profissional responsável.

O relatório deve distinguir dados observados de interpretações. Não
diagnosticar, não afirmar causalidade sem evidência e não prescrever
automaticamente mudanças de dieta ou treino.

## 5. Inteligência artificial --- etapa futura

Planejar a arquitetura para uma futura assistente que responda perguntas
sobre os dados registrados, por exemplo: - Como evoluíram minhas cargas
neste mês? - Quais exercícios não apresentam progressão recente? - Como
foi minha adesão alimentar no período? - O que mudou nas minhas medidas?

A IA deverá citar os registros que embasam suas respostas, sinalizar
quando faltarem dados e não substituir avaliação profissional. Não
alterar automaticamente dieta, treino, suplementação ou metas.

## 6. Privacidade e segurança

-   Dados de saúde, medidas e fotos são sensíveis: coletar apenas o
    necessário.
-   Manter os dados privados por padrão.
-   Não incluir fotos ou dados pessoais em serviços externos sem
    consentimento explícito.
-   Planejar autenticação e separação dos dados por usuário antes de
    abrir o app a outras pessoas.
-   Prever exportação e exclusão de dados.
-   Nunca inserir chaves secretas ou credenciais diretamente no
    código-fonte.

## 7. MVP --- ordem sugerida de implementação

1.  Criar a estrutura do projeto e o layout responsivo.
2.  Criar navegação: Início, Treinos, Nutrição, Evolução e Revisão.
3.  Implementar cadastro e edição de treinos.
4.  Implementar registro de sessões, cargas e repetições.
5.  Implementar cadastro do plano alimentar e registro de refeições.
6.  Implementar peso, medidas e histórico.
7.  Implementar resumo quinzenal baseado nos dados registrados.
8.  Adicionar persistência segura dos dados.
9.  Testar em celular e computador.

Começar simples. Não implementar todas as funcionalidades de uma vez.
Entregar uma etapa funcional, testar e só então avançar.

## 8. Dados pessoais e planos atuais

A usuária informou que deseja usar sua rotina atual de musculação e sua
dieta da nutricionista como ponto de partida, mas os documentos atuais
de treino e dieta ainda precisam ser fornecidos e confirmados.

**Não cadastrar como atuais informações antigas de conversas ou planos
anteriores.** Até receber os materiais atualizados, usar dados fictícios
claramente identificados como demonstração ou deixar os campos vazios.

## 9. Ambiente de desenvolvimento

A usuária tem acesso a um MacBook Air com chip M1. A versão do macOS
informada na conversa foi 27.2.1; confirmar a versão diretamente no
equipamento antes de tomar decisões de compatibilidade.

O desenvolvimento poderá usar Codex como agente de programação. O
ambiente, framework, banco de dados e hospedagem devem ser escolhidos
após verificar compatibilidade, simplicidade, custos e necessidades
reais do MVP.

## 10. Instrução inicial para o agente de programação

Leia este documento antes de alterar arquivos. Primeiro, inspecione o
ambiente e apresente um plano curto para iniciar o MVP SOMACS. Não
sobrescreva arquivos existentes sem explicar. Não invente dados
pessoais, dieta ou treino. Priorize uma interface responsiva, acessível
e visualmente alinhada à identidade descrita. Implemente em etapas
pequenas e explique como executar e testar cada etapa.
