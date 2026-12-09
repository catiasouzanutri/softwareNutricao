# Avaliação antropométrica

Fica na ficha do paciente, em **Avaliações** (registro) e **Evolução** (gráficos, comparação e PDF).

## O que é calculado
| Cálculo | Fórmula |
|---|---|
| IMC | peso (kg) / altura (m)² |
| Cintura/quadril | cintura / quadril |
| Cintura/estatura | cintura / altura (mesma unidade) |
| Média da dobra | média de 2 ou 3 aferições |
| % de gordura | 495 / densidade corporal − 450 (Siri, 1961) |
| Massa gorda | peso × % de gordura |
| Massa livre de gordura | peso − massa gorda |

## Protocolos
| Protocolo | Pontos | Idade válida |
|---|---|---|
| Jackson & Pollock 3 | homens: peitoral, abdominal, coxa. Mulheres: tricipital, supra-ilíaca, coxa | H 18–61, M 18–55 |
| Jackson & Pollock 7 | peitoral, axilar média, tricipital, subescapular, abdominal, supra-ilíaca, coxa | H 18–61, M 18–55 |
| Durnin & Womersley 4 | bicipital, tricipital, subescapular, supra-ilíaca | H 17–72, M 16–68 |

O app não calcula fora da faixa de idade, sem sexo e data de nascimento no cadastro ou com ponto incompleto.
Gordura e massas só são comparadas entre avaliações do mesmo protocolo. A supra-ilíaca de cada autor é um ponto diferente.

## Referências
- Jackson AS, Pollock ML. Generalized equations for predicting body density of men. *Br J Nutr.* 1978;40(3):497-504.
- Jackson AS, Pollock ML, Ward A. Generalized equations for predicting body density of women. *Med Sci Sports Exerc.* 1980;12(3):175-181.
- Durnin JVGA, Womersley J. Body fat assessed from total body density and its estimation from skinfold thickness: measurements on 481 men and women aged from 16 to 72 years. *Br J Nutr.* 1974;32(1):77-97.
- Siri WE. Body composition from fluid spaces and density: analysis of methods. In: Brozek J, Henschel A, eds. *Techniques for measuring body composition.* Washington: National Academy of Sciences; 1961. p. 223-244.

Os coeficientes e a descrição dos pontos devem ser conferidos nos originais antes do uso clínico.

## Novo protocolo
Em `somacs-app/src/anthropometry/protocols.ts`, acrescente os pontos em `skinfoldSites` e um item em `protocols`. Adicione um teste em `somacs-app/tests/`.

## Banco de dados
No modo com login, aplique `supabase/migrations/202612100004_avaliacao_antropometrica.sql` (coluna `details` em `patient_measurements`). Sem ela, salvar uma avaliação mostra um aviso.

## Testes
`npm test` dentro de `somacs-app`.
