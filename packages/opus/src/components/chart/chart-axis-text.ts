import type { ChartTextContext } from './chart-painter'

export function chartAxisTitle(label?: string, unit?: string) {
  return label && unit ? `${label} (${unit})` : label || unit || ''
}

/** Shortens a text to the room it has, down to its first letters. */
export function fitChartText(context: ChartTextContext, text: string, limit: number) {
  const width = context.measureText(text).width
  if (width <= limit) return { text, width }
  const ellipsis = '…'
  if (context.measureText(ellipsis).width > limit) return
  const characters = Array.from(text)
  let start = 0
  let end = characters.length
  while (start < end) {
    const middle = Math.ceil((start + end) / 2)
    if (context.measureText(characters.slice(0, middle).join('') + ellipsis).width <= limit) start = middle
    else end = middle - 1
  }
  const fitted = characters.slice(0, start).join('') + ellipsis
  return { text: fitted, width: context.measureText(fitted).width }
}
