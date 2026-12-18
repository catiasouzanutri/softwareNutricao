// Lê a planilha oficial da TACO (NEPA/Unicamp, 4ª edição) e gera o SQL de importação.
// Uso: node --experimental-strip-types tools/taco.ts Taco-4a-Edicao.xlsx ../supabase/seed/taco_4.sql
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { inflateRawSync } from 'node:zlib'

export type Row = Record<string, string>

export interface TacoFood {
  source_id: string; name: string; category: string; preparation_state: string
  energy_kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null
  saturated_fat_g: number | null; trans_fat_g: number | null; fiber_g: number | null; sodium_mg: number | null; sugars_g: number | null
  other_nutrients: Record<string, number>; trace_fields: string[]
}

const round = (value: number) => Math.round(value * 10000) / 10000

/** Número vira número; "Tr" é traço; "NA", "*" e vazio são desconhecidos. Nunca vira zero. */
export function cell(text: string | undefined): { value: number | null; trace: boolean; invalid?: string } {
  const clean = (text ?? '').trim()
  if (clean === 'Tr') return { value: null, trace: true }
  if (clean === '' || clean === 'NA' || clean === '*') return { value: null, trace: false }
  const value = Number(clean)
  // Célula digitada errada na origem: não se adivinha o número, fica desconhecido e é relatado.
  if (!Number.isFinite(value)) return { value: null, trace: false, invalid: clean }
  // Carboidrato "por diferença" pode dar um resíduo negativo de cálculo (ex.: -0,03).
  return { value: value < 0 && value > -0.05 ? 0 : round(value), trace: false }
}

const states: [RegExp, string][] = [
  [/\bcrua?s?\b/, 'cru'], [/\bcozid[oa]s?\b/, 'cozido'], [/\bassad[oa]s?\b/, 'assado'], [/\bgrelhad[oa]s?\b/, 'grelhado'],
  [/\bfrit[oa]s?\b/, 'frito'], [/\brefogad[oa]s?\b/, 'refogado'], [/\btorrad[oa]s?\b/, 'torrado'],
]

/** Só o que o nome diz. Sem indicação, fica vazio. */
export function preparationState(name: string) {
  const lower = name.toLocaleLowerCase('pt-BR')
  return states.filter(([pattern]) => pattern.test(lower)).map(([, state]) => state).join(', ')
}

const main = { energy_kcal: 'D', protein_g: 'F', fat_g: 'G', carbs_g: 'I', fiber_g: 'J', sodium_mg: 'R' } as const
const extra = {
  umidade_pct: 'C', colesterol_mg: 'H', cinzas_g: 'K', calcio_mg: 'L', magnesio_mg: 'M', manganes_mg: 'O', fosforo_mg: 'P', ferro_mg: 'Q',
  potassio_mg: 'S', cobre_mg: 'T', zinco_mg: 'U', retinol_mcg: 'V', re_mcg: 'W', rae_mcg: 'X', tiamina_mg: 'Y', riboflavina_mg: 'Z',
  piridoxina_mg: 'AA', niacina_mg: 'AB', vitamina_c_mg: 'AC',
} as const

const isFood = (row: Row) => /^\d+$/.test(row.A ?? '') && Boolean(row.B)

/** `composition` é a aba principal; `fats` é a aba de ácidos graxos. */
export function parseTaco(composition: Row[], fats: Row[], problems: string[] = []): TacoFood[] {
  const fatById = new Map(fats.filter((row) => /^\d+$/.test(row.A ?? '')).map((row) => [row.A, row]))
  const foods: TacoFood[] = []
  let category = ''
  for (const row of composition) {
    if (!isFood(row)) {
      if (row.A && !row.B && !['Alimento', 'Legenda'].includes(row.A) && !/^(Número|\d)/.test(row.A)) category = row.A.trim()
      continue
    }
    const trace: string[] = []
    const read = (field: string, text: string | undefined) => { const result = cell(text); if (result.trace) trace.push(field); if (result.invalid) problems.push(`item ${row.A} (${row.B}), ${field}: "${result.invalid}"`); return result.value }
    const values = Object.fromEntries(Object.entries(main).map(([field, column]) => [field, read(field, row[column])])) as Record<keyof typeof main, number | null>
    const other: Record<string, number> = {}
    for (const [field, column] of Object.entries(extra)) { const value = read(field, row[column]); if (value !== null) other[field] = value }
    const fat = fatById.get(row.A)
    const saturated = read('saturated_fat_g', fat?.C)
    // Trans = soma dos isômeros informados (18:1t e 18:2t).
    const isomers = [cell(fat?.X), cell(fat?.Y)]
    for (const item of isomers) if (item.invalid) problems.push(`item ${row.A} (${row.B}), trans_fat_g: "${item.invalid}"`)
    const known = isomers.flatMap((item) => item.value === null ? [] : [item.value])
    const transFat = known.length ? round(known.reduce((sum, value) => sum + value, 0)) : null
    if (transFat === null && isomers.some((item) => item.trace)) trace.push('trans_fat_g')
    foods.push({ source_id: row.A, name: row.B.trim(), category, preparation_state: preparationState(row.B), ...values,
      saturated_fat_g: saturated, trans_fat_g: transFat, sugars_g: null, other_nutrients: other, trace_fields: trace })
  }
  return foods
}

/** SQL que pode rodar várias vezes: insere o que falta e só atualiza o que mudou. */
export function importSql(foods: TacoFood[], fileName: string) {
  const json = JSON.stringify(foods)
  if (json.includes('$taco$')) throw new Error('Conteúdo inesperado na planilha.')
  const numbers = ['energy_kcal', 'protein_g', 'carbs_g', 'fat_g', 'saturated_fat_g', 'trans_fat_g', 'fiber_g', 'sodium_mg', 'sugars_g']
  const columns = ['name', 'category', 'preparation_state', ...numbers, 'other_nutrients', 'trace_fields']
  return `-- Fonte: TACO - Tabela Brasileira de Composição de Alimentos, 4ª edição. NEPA/UNICAMP, 2011.
-- Gerado por somacs-app/tools/taco.ts a partir de ${fileName}. Não editar à mão.
with upsert as (
  insert into public.foods (source, source_id, source_version, reliability, ${columns.join(', ')})
  select 'taco', source_id, '4a edicao', 'oficial', ${columns.join(', ')}
  from jsonb_to_recordset($taco$${json}$taco$::jsonb) as t(source_id text, name text, category text, preparation_state text, ${numbers.map((name) => `${name} numeric`).join(', ')}, other_nutrients jsonb, trace_fields text[])
  on conflict (source, source_id, owner_id) do update set ${columns.map((name) => `${name} = excluded.${name}`).join(', ')}
  where (${columns.map((name) => `foods.${name}`).join(', ')}) is distinct from (${columns.map((name) => `excluded.${name}`).join(', ')})
  returning (xmax = 0) as novo
)
insert into public.import_batches (source, file_name, total_rows, inserted_rows, updated_rows)
select 'taco', '${fileName}', ${foods.length}, count(*) filter (where novo), count(*) filter (where not novo) from upsert
returning total_rows, inserted_rows, updated_rows;
`
}

function unzip(buffer: Buffer) {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  const files = new Map<string, () => string>()
  let at = buffer.readUInt32LE(end + 16)
  for (let index = 0; index < buffer.readUInt16LE(end + 10); index += 1) {
    const method = buffer.readUInt16LE(at + 10), size = buffer.readUInt32LE(at + 20), nameLength = buffer.readUInt16LE(at + 28), local = buffer.readUInt32LE(at + 42)
    const name = buffer.toString('utf8', at + 46, at + 46 + nameLength)
    files.set(name, () => {
      const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28)
      const data = buffer.subarray(start, start + size)
      return (method === 0 ? data : inflateRawSync(data)).toString('utf8')
    })
    at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32)
  }
  return files
}

const decode = (text: string) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code))).replace(/&amp;/g, '&')
const texts = (xml: string) => decode([...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((match) => match[1]).join(''))

export function readSheets(buffer: Buffer, numbers: number[]): Row[][] {
  const files = unzip(buffer)
  const shared = [...files.get('xl/sharedStrings.xml')!().matchAll(/<si>([\s\S]*?)<\/si>/g)].map((match) => texts(match[1]))
  return numbers.map((number) => [...files.get(`xl/worksheets/sheet${number}.xml`)!().matchAll(/<row\s[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)].map((row) => {
    const cells: Row = {}
    for (const match of (row[1] ?? '').matchAll(/<c\s+r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const [, column, attributes, body = ''] = match
      const value = /<v>([^<]*)<\/v>/.exec(body)?.[1]
      const text = value === undefined ? texts(body) : attributes.includes('t="s"') ? shared[Number(value)] : decode(value)
      if (text.trim()) cells[column] = text
    }
    return cells
  }))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [input, output] = process.argv.slice(2)
  const [composition, fats] = readSheets(readFileSync(input), [1, 2])
  const problems: string[] = []
  const foods = parseTaco(composition, fats, problems)
  if (foods.length !== 597 || new Set(foods.map((food) => food.source_id)).size !== 597) throw new Error(`Esperava 597 alimentos, li ${foods.length}.`)
  writeFileSync(output, importSql(foods, input.split('/').pop()!))
  console.log(`${foods.length} alimentos gravados em ${output}`)
  console.log(problems.length ? `Células ilegíveis na origem (gravadas como desconhecido):\n${problems.join('\n')}` : 'Nenhuma célula ilegível.')
}
