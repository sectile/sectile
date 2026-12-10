const hangulInitials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const initialQueryPattern = new RegExp(`^[${hangulInitials}\\u1100-\\u1112]+$`, 'u')

function toHangulInitials(text: string): string {
  return text.replace(/[\u1100-\u1112\uAC00-\uD7A3]/gu, character => {
    const code = character.charCodeAt(0)
    const index = code < 0xAC00 ? code - 0x1100 : Math.floor((code - 0xAC00) / (21 * 28))
    return hangulInitials[index]!
  })
}

/**
 * Opus's default search policy: a case-insensitive substring match, plus consecutive Hangul
 * initial consonants when the query has nothing else, ignoring spaces. Sectile leaves matching
 * to the caller, so Opus passes this through Combobox `matches`, TreeSelect search resolution,
 * and command palette groups, and each of those accepts a replacement.
 * Case folding does not use the host locale, so server and browser agree.
 */
export function isSearchMatch(text: string, query: string): boolean {
  const term = query.trim().normalize('NFC').toLowerCase()
  if (!term) return true

  const value = text.normalize('NFC').toLowerCase()
  if (value.includes(term)) return true

  const initials = term.replace(/\s+/gu, '')
  return initialQueryPattern.test(initials)
    && toHangulInitials(value.replace(/\s+/gu, '')).includes(toHangulInitials(initials))
}
