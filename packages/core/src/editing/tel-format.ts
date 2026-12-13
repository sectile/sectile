import { normalizeTelText } from './tel-text.js'

/** The two policies a telephone field accepts. Structurally the `policies` of the DOM and Vue tel field, which depend on Core and so cannot be imported here. */
export interface KoreaTelPolicies {
  /** The canonical `+82` value of typed text, or null when the text is not a South Korean number of a supported class. */
  readonly parse: (text: string) => string | null
  /** The national display of a canonical `+82` value, `010-1234-5678` or `02-312-3456`; any other value is returned unchanged. */
  readonly format: (value: string) => string
}

/** Area codes without the trunk 0 that carry two digits: mobile 010, regional 031 to 033, 041 to 044, 051 to 055, 061 to 064 and internet phone 070. Seoul, 02, is the one-digit code. */
const AREA_CODES = ' 10 31 32 33 41 42 43 44 51 52 53 54 55 61 62 63 64 70 '

/**
 * The digits of the area code of a national number without its trunk 0 (1 or 2), or 0 when the text is not a number of a supported class.
 * Subscriber numbers carry 7 or 8 digits and never start with 0, which also keeps `020` from reading as Seoul.
 */
function areaLength(national: string): number {
  const area = national.charCodeAt(0) === 50 ? 1 : AREA_CODES.includes(` ${national.slice(0, 2)} `) ? 2 : 0
  const length = national.length
  if (area === 0 || length < area + 7 || length > area + 8 || national.charCodeAt(area) === 48) return 0
  for (let index = area; index < length; index++) {
    const unit = national.charCodeAt(index)
    if (unit < 48 || unit > 57) return 0
  }
  return area
}

/**
 * Ready-made South Korean policies for a telephone field: canonical form `+82` and the national digits without the
 * trunk 0 (`+821012345678`), display `010-1234-5678`. Accepted: mobile 010, Seoul 02, regional 031 to 033, 041 to 044,
 * 051 to 055 and 061 to 064, and internet phone 070, typed with the trunk 0 or as `+82` (also `+82 (0)10`). The legacy
 * mobile prefixes 011 and 016 to 019, 050, 080 and service numbers such as 1588 are not supported and are rejected. Typed text is read by
 * `normalizeTelText` (digits, separators and fullwidth forms, one scan, rejected unread above 64 code units).
 */
export const koreaTelPolicies: KoreaTelPolicies = {
  parse(text) {
    const result = normalizeTelText(text)
    if (!result.ok) return null
    const value = result.value
    let national: string
    if (value.charCodeAt(0) === 43) {
      if (!value.startsWith('+82')) return null
      national = value.slice(value.charCodeAt(3) === 48 ? 4 : 3)
    } else if (value.charCodeAt(0) === 48) national = value.slice(1)
    else return null
    return areaLength(national) === 0 ? null : `+82${national}`
  },
  format(value) {
    if (!value.startsWith('+82')) return value
    const national = value.slice(3)
    const area = areaLength(national)
    if (area === 0) return value
    const split = national.length - 4
    return `0${national.slice(0, area)}-${national.slice(area, split)}-${national.slice(split)}`
  },
}
