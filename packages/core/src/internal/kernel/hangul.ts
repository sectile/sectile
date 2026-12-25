/** Hangul as a two-set keyboard types it: every syllable is a run of single jamo, one for each key. */

export const syllableFirst = 0xAC00
export const syllableLast = 0xD7A3
export const compatibleFirst = 0x3131
export const standaloneJamoLast = 0x318E
const medialFinalCount = 21 * 28
const compatibleVowelFirst = 0x314F
const compatibleLast = 0x3163

// Compatibility consonants for the 19 initials and the 27 finals of a precomposed syllable.
const initials = [0x3131, 0x3132, 0x3134, 0x3137, 0x3138, 0x3139, 0x3141, 0x3142, 0x3143, 0x3145, 0x3146, 0x3147, 0x3148, 0x3149, 0x314A, 0x314B, 0x314C, 0x314D, 0x314E]
const finals = [0, 0x3131, 0x3132, 0x3133, 0x3134, 0x3135, 0x3136, 0x3137, 0x3139, 0x313A, 0x313B, 0x313C, 0x313D, 0x313E, 0x313F, 0x3140, 0x3141, 0x3142, 0x3144, 0x3145, 0x3146, 0x3147, 0x3148, 0x314A, 0x314B, 0x314C, 0x314D, 0x314E]

// Compound compatibility jamo that a two-set input method composes from two keys: compound, first, second.
const compounds: readonly (readonly [number, number, number])[] = [
  [0x3133, 0x3131, 0x3145], [0x3135, 0x3134, 0x3148], [0x3136, 0x3134, 0x314E],
  [0x313A, 0x3139, 0x3131], [0x313B, 0x3139, 0x3141], [0x313C, 0x3139, 0x3142],
  [0x313D, 0x3139, 0x3145], [0x313E, 0x3139, 0x314C], [0x313F, 0x3139, 0x314D],
  [0x3140, 0x3139, 0x314E], [0x3144, 0x3142, 0x3145],
  [0x3158, 0x3157, 0x314F], [0x3159, 0x3157, 0x3150], [0x315A, 0x3157, 0x3163],
  [0x315D, 0x315C, 0x3153], [0x315E, 0x315C, 0x3154], [0x315F, 0x315C, 0x3163],
  [0x3162, 0x3161, 0x3163],
]

// The two keys of each compound packed as `first << 16 | second`, indexed from the first compatibility
// jamo; 0 marks a single jamo. A flat table keeps the per-code lookup of the matching loop a typed-array read.
const compoundKeys = /* @__PURE__ */ (() => {
  const keys = new Int32Array(compatibleLast - compatibleFirst + 1)
  for (const [code, first, second] of compounds) keys[code - compatibleFirst] = first << 16 | second
  return keys
})()

/** What `jamoOf` wrote for the last code unit; a precomposed syllable yields at most five. */
export const jamo: Int32Array = /* @__PURE__ */ new Int32Array(5)

function emitCompatible(code: number, at: number): number {
  const pair = code >= compatibleFirst && code <= compatibleLast ? compoundKeys[code - compatibleFirst]! : 0
  if (pair === 0) {
    jamo[at] = code
    return at + 1
  }
  jamo[at] = pair >> 16
  jamo[at + 1] = pair & 0xFFFF
  return at + 2
}

/** Writes the jamo of one code unit into `jamo` and returns their count. Any other code unit stands for itself. */
export function jamoOf(code: number): number {
  // Every code unit below the conjoining jamo block is its own single code.
  if (code < 0x1100) {
    jamo[0] = code
    return 1
  }
  if (code >= syllableFirst && code <= syllableLast) {
    const index = code - syllableFirst
    const final = index % 28
    jamo[0] = initials[(index / medialFinalCount) | 0]!
    const end = emitCompatible(compatibleVowelFirst + (((index % medialFinalCount) / 28) | 0), 1)
    return final === 0 ? end : emitCompatible(finals[final]!, end)
  }
  if (code >= compatibleFirst && code <= compatibleLast) return emitCompatible(code, 0)
  if (code >= 0x1100 && code <= 0x1112) return emitCompatible(initials[code - 0x1100]!, 0)
  if (code >= 0x1161 && code <= 0x1175) return emitCompatible(compatibleVowelFirst + code - 0x1161, 0)
  if (code >= 0x11A8 && code <= 0x11C2) return emitCompatible(finals[code - 0x11A7]!, 0)
  jamo[0] = code
  return 1
}

/** The initial of one code unit, `-1` for whitespace, or the code unit itself. */
export function initialOf(code: number): number {
  if (isSpace(code)) return -1
  if (code >= syllableFirst && code <= syllableLast) return initials[((code - syllableFirst) / medialFinalCount) | 0]!
  if (code >= 0x1100 && code <= 0x1112) return initials[code - 0x1100]!
  return code
}

/** The initial consonants that a text consists of, without its spaces, or null for a text with anything else. */
export function initialsOf(text: string): readonly number[] | null {
  const codes: number[] = []
  for (let index = 0; index < text.length; index++) {
    const code = initialOf(text.charCodeAt(index))
    if (code < 0) continue
    if (text.charCodeAt(index) >= syllableFirst || !initials.includes(code)) return null
    codes.push(code)
  }
  return codes.length === 0 ? null : codes
}

export function isStandaloneJamo(code: number): boolean {
  return (code >= compatibleFirst && code <= standaloneJamoLast) || (code >= 0x1100 && code <= 0x11FF)
}

export function isSpace(code: number): boolean {
  return code === 0x20 || (code >= 0x09 && code <= 0x0D) || code === 0xA0 || code === 0x1680
    || (code >= 0x2000 && code <= 0x200A) || code === 0x2028 || code === 0x2029 || code === 0x202F
    || code === 0x205F || code === 0x3000 || code === 0xFEFF
}
