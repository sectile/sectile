import { formatExactRatioPercentage, type BoundedRangeInput, type ExactRatio, type QuantizedRange } from '@sectile/core/range'

export function normalizeDecimalInput(value: number | string): string {
  if (typeof value === 'string') return value
  if (!Number.isFinite(value)) throw new TypeError('Decimal number input must be finite.')
  return expandExponent(String(value))
}

/** The bounds and the step that the props of a control name. */
export function normalizeRangeInput(
  { min, max, step }: Readonly<Record<'min' | 'max' | 'step', number | string>>,
): Pick<BoundedRangeInput, 'min' | 'max' | 'step'> {
  return { min: normalizeDecimalInput(min), max: normalizeDecimalInput(max), step: normalizeDecimalInput(step) }
}

/** How far a value of a range lies between its bounds, in percent. */
export function percentageOnRange(range: QuantizedRange, value: string): number {
  return Number(formatExactRatioPercentage(range.ratioOfTick(range.tickOf(value) as number) as ExactRatio))
}

function expandExponent(value: string): string {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/u.exec(value)
  if (match === null) return value
  const sign = match[1] === '-' ? '-' : ''
  const integer = match[2] ?? '0'
  const fraction = match[3] ?? ''
  const exponent = Number(match[4])
  const digits = `${integer}${fraction}`
  const decimalIndex = integer.length + exponent
  if (decimalIndex <= 0) return `${sign}0.${'0'.repeat(-decimalIndex)}${digits}`
  if (decimalIndex >= digits.length) return `${sign}${digits}${'0'.repeat(decimalIndex - digits.length)}`
  return `${sign}${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`
}
