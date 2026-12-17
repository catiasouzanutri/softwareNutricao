/**
 * Protocolos de dobras cutâneas. Cada um tem os próprios pontos, população e equação:
 * resultados de protocolos diferentes não devem ser comparados entre si.
 * Para cadastrar outro protocolo, acrescente os pontos em `skinfoldSites` e um item em `protocols`.
 */
export type Sex = 'female' | 'male'

export const skinfoldSites = {
  chest: { label: 'Peitoral', how: 'Dobra diagonal entre a linha axilar anterior e o mamilo: na metade da distância em homens, a um terço (a partir da axila) em mulheres.' },
  midaxillary: { label: 'Axilar média', how: 'Dobra vertical na linha axilar média, na altura do processo xifoide.' },
  triceps: { label: 'Tricipital', how: 'Dobra vertical na face posterior do braço, no ponto médio entre o acrômio e o olécrano, com o braço relaxado.' },
  subscapular: { label: 'Subescapular', how: 'Dobra oblíqua (45°), 1 a 2 cm abaixo do ângulo inferior da escápula.' },
  abdominal: { label: 'Abdominal', how: 'Dobra vertical, cerca de 2 cm à direita da cicatriz umbilical.' },
  suprailiac_jp: { label: 'Supra-ilíaca (Jackson & Pollock)', how: 'Dobra oblíqua acima da crista ilíaca, na linha axilar anterior.' },
  thigh: { label: 'Coxa', how: 'Dobra vertical na face anterior da coxa, a meio caminho entre a prega inguinal e a borda superior da patela.' },
  biceps: { label: 'Bicipital', how: 'Dobra vertical na face anterior do braço, sobre o ventre do bíceps, na mesma altura do ponto tricipital.' },
  suprailiac_dw: { label: 'Supra-ilíaca (linha axilar média)', how: 'Dobra logo acima da crista ilíaca, na linha axilar média.' },
  calf: { label: 'Panturrilha', how: 'Dobra vertical na face medial da perna, na altura do maior perímetro, com o joelho a 90°.' },
} as const
export type SiteId = keyof typeof skinfoldSites

export interface Protocol {
  id: string
  name: string
  sites: (sex: Sex) => SiteId[]
  /** Faixa de idade, em anos completos, da amostra que originou a equação. */
  ages: Record<Sex, [number, number]>
  population: string
  references: string[]
  /** Densidade corporal em g/cm³. `sum` é a soma das médias, em mm. */
  density: (sum: number, age: number, sex: Sex) => number
}

const SIRI = 'Siri WE. Body composition from fluid spaces and density: analysis of methods. In: Brozek J, Henschel A, eds. Techniques for measuring body composition. Washington: National Academy of Sciences; 1961. p. 223-244. (%G = 495 / densidade − 450)'
const JP_MEN = 'Jackson AS, Pollock ML. Generalized equations for predicting body density of men. British Journal of Nutrition. 1978;40(3):497-504.'
const JPW_WOMEN = 'Jackson AS, Pollock ML, Ward A. Generalized equations for predicting body density of women. Medicine and Science in Sports and Exercise. 1980;12(3):175-181.'
const DW = 'Durnin JVGA, Womersley J. Body fat assessed from total body density and its estimation from skinfold thickness: measurements on 481 men and women aged from 16 to 72 years. British Journal of Nutrition. 1974;32(1):77-97.'
const PETROSKI = 'Petroski EL. Desenvolvimento e validação de equações generalizadas para a estimativa da densidade corporal em adultos. Tese de doutorado. Santa Maria: UFSM; 1995.'
const JP_AGES: Record<Sex, [number, number]> = { male: [18, 61], female: [18, 55] }
const JP_POPULATION = 'Adultos de composição corporal variada, em amostra norte-americana majoritariamente branca. Não se aplica a crianças, adolescentes ou gestantes. Em atletas de elite, idosos e obesidade grave o erro tende a ser maior.'

/** [idade mínima, c, m] da equação densidade = c − m × log10(soma). */
const DW_BANDS: Record<Sex, [number, number, number][]> = {
  male: [[17, 1.1620, 0.0630], [20, 1.1631, 0.0632], [30, 1.1422, 0.0544], [40, 1.1620, 0.0700], [50, 1.1715, 0.0779]],
  female: [[16, 1.1549, 0.0678], [20, 1.1599, 0.0717], [30, 1.1423, 0.0632], [40, 1.1333, 0.0612], [50, 1.1339, 0.0645]],
}

export const protocols: Protocol[] = [
  {
    id: 'jp3', name: 'Jackson & Pollock, 3 dobras', ages: JP_AGES, population: JP_POPULATION, references: [JP_MEN, JPW_WOMEN, SIRI],
    sites: (sex) => sex === 'male' ? ['chest', 'abdominal', 'thigh'] : ['triceps', 'suprailiac_jp', 'thigh'],
    density: (s, age, sex) => sex === 'male'
      ? 1.10938 - 0.0008267 * s + 0.0000016 * s * s - 0.0002574 * age
      : 1.0994921 - 0.0009929 * s + 0.0000023 * s * s - 0.0001392 * age,
  },
  {
    id: 'jp7', name: 'Jackson & Pollock, 7 dobras', ages: JP_AGES, population: JP_POPULATION, references: [JP_MEN, JPW_WOMEN, SIRI],
    sites: () => ['chest', 'midaxillary', 'triceps', 'subscapular', 'abdominal', 'suprailiac_jp', 'thigh'],
    density: (s, age, sex) => sex === 'male'
      ? 1.112 - 0.00043499 * s + 0.00000055 * s * s - 0.00028826 * age
      : 1.097 - 0.00046971 * s + 0.00000056 * s * s - 0.00012828 * age,
  },
  {
    id: 'dw4', name: 'Durnin & Womersley, 4 dobras', ages: { male: [17, 72], female: [16, 68] }, references: [DW, SIRI],
    population: 'Adultos e adolescentes mais velhos de uma amostra escocesa. Não se aplica a crianças ou gestantes.',
    sites: () => ['biceps', 'triceps', 'subscapular', 'suprailiac_dw'],
    density: (s, age, sex) => {
      const [, c, m] = [...DW_BANDS[sex]].reverse().find(([from]) => age >= from) ?? DW_BANDS[sex][0]
      return c - m * Math.log10(s)
    },
  },
  {
    id: 'petroski4', name: 'Petroski (1995), 4 dobras', ages: { male: [18, 61], female: [18, 51] }, references: [PETROSKI, SIRI],
    population: 'Adultos do sul do Brasil. Não se aplica a crianças ou gestantes.',
    sites: (sex) => sex === 'male' ? ['subscapular', 'triceps', 'suprailiac_dw', 'calf'] : ['midaxillary', 'suprailiac_dw', 'thigh', 'calf'],
    density: (s, age, sex) => sex === 'male'
      ? 1.10726863 - 0.00081201 * s + 0.00000212 * s * s - 0.00041761 * age
      : 1.1954713 - 0.07513507 * Math.log10(s) - 0.00041072 * age,
  },
]
export const findProtocol = (id: string) => protocols.find((protocol) => protocol.id === id)
