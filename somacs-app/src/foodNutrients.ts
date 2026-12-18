// Cálculo por quantidade. Valores sempre por 100 g; desconhecido continua desconhecido.

/** Nutriente consumido = gramas × valor por 100 g / 100. */
export function consumed(grams: number, per100g: number | null): number | null {
  if (per100g === null || !Number.isFinite(grams) || grams < 0) return null
  return grams * per100g / 100
}

/** Soma o que é conhecido e conta o que falta, para a tela poder avisar que o total é parcial. */
export function total(values: (number | null)[]): { value: number | null; missing: number } {
  const known = values.filter((value): value is number => value !== null)
  return { value: known.length ? known.reduce((sum, value) => sum + value, 0) : null, missing: values.length - known.length }
}
