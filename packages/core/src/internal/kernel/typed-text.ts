/**
 * Compares a name with what a person has typed of it so far, letter by letter.
 *
 * Which characters are the same letter is taken from the default search collation of Unicode (CLDR root, first level).
 * It is a fixed table, because browsers answer differently for it and a server has to agree with all of them. It is
 * the same in every language, so a language that has ä or ñ as a letter of its own needs a rule of its own.
 */
import { initialOf, initialsOf, isSpace, jamo, jamoOf, syllableFirst, syllableLast } from './hangul.js'

// The marks without a letter of their own as gaps and lengths in base 36: accents, points, tones and voicing, but not
// the vowel signs of Indic and Thai scripts.
const markRanges = 'lc 2q 81 6 7c 18 2 0 2 1 2 1 2 0 21 a 1d k h 0 2u 6 3 5 3 1 2 3 10 0 v q 4h 8 a 0 r 1 3 7 2 2 2 4 18 2 1o 8 17 n 2 w 1l 0 l 3 19 2 1l 0 1u 5 1l 0 1g 1 g 2 1l 0 1q 9 1l 0 p 0 19 0 3i 4 1k 0 1x 2 1l 0 1j g 3i 2 53 0 d 7 3e 6 22 1 s 0 2 0 2 0 5 1 1r 1 3 1 3 1 1r 0 34 2 md 2 ut 1 h b 2 0 a 0 1a 2 2 0 8a 2 8p b 1d e 3 a 4 1h 1c 0 1j 8 d 2 2s 0 29 0 49 2 2 k 5 0 7 0 3 2 5j 9 2 6 10 a k1 w 2db 2 3y 0 iz 5 2y 1 n9x 3 a 1 37 1 7u 0 39 1 1w 0 r h 1m 2 2b 3 1c 0 7g 0 2 0 8b 0 fn6 0 ki f h f'
// Letters that stand for two letters or for a plain letter with a mark: the letter itself, then the two.
const composed = 'łl\u0335øo\u0338đd\u0335ðd\u0336ħh\u0335ґг\u0300ىي\u0670ةه\u0308æaeœoeßss'
// Other shapes of a letter: the small kana, and the letters at the end of a Greek or Hebrew word.
const shapes = 'ςσךכםמןנףפץצぁあぃいぅうぇえぉおっつゃやゅゆょよゎわゕかゖけ'
const short = '\u0439'
const breve = 0x306
const space = 0x20

interface LetterTable {
  readonly marks: ReadonlySet<number>
  readonly letters: ReadonlyMap<string, string>
}

let table: LetterTable | undefined

/** Made for the first letter that needs it: most names need none of this. */
function letterTable(): LetterTable {
  if (table !== undefined) return table
  const marks = new Set<number>(), letters = new Map<string, string>()
  let at = 0
  markRanges.split(' ').forEach((text, index) => {
    const step = Number.parseInt(text, 36)
    if (index % 2 === 0) marks.add(at += step)
    else for (const end = at + step; at < end;) marks.add(++at)
  })
  for (let index = 0; index < composed.length; index += 3) letters.set(composed[index]!, composed.slice(index + 1, index + 3))
  for (let index = 0; index < shapes.length; index += 2) letters.set(shapes[index]!, shapes[index + 1]!)
  return table = { marks, letters }
}

const invisible = /^[\p{DI}\u0640]$/u

/** The letters and marks of one character, for a character that is neither ASCII nor a Hangul syllable. */
function spell(character: string): readonly number[] {
  const { letters } = letterTable()
  const codes: number[] = []
  // Unicode takes the breve of this letter for a part of it.
  if (character === short || character === '\u0419') return [0x439]
  for (const part of character.normalize('NFKD').toLowerCase()) {
    if (invisible.test(part)) continue
    const code = part.codePointAt(0)!
    if (isSpace(code)) codes.push(space)
    else if (code >= 0x30A1 && code <= 0x30F6) {
      const plain = String.fromCharCode(code - 0x60)
      codes.push((letters.get(plain) ?? plain).charCodeAt(0))
    } else if (code >= 0x1100 && code <= 0x11FF) {
      for (let index = 0, count = jamoOf(code); index < count; index++) codes.push(jamo[index]!)
    } else for (const letter of letters.get(part) ?? part) codes.push(letter.codePointAt(0)!)
  }
  return codes
}

/** Reads the letters and marks of a text in turn, until `take` refuses one. White space of any length is one space. */
function read(text: string, take: (code: number, mark: boolean) => boolean): void {
  let spaced = false
  const pass = (code: number): boolean => {
    if (code >= 0x300 && letterTable().marks.has(code)) return take(code, true)
    if (code === space && spaced) return true
    spaced = code === space
    return take(code, false)
  }
  for (let index = 0; index < text.length;) {
    const code = text.charCodeAt(index)
    if (code < 0x80) {
      index++
      if (!pass(code >= 0x41 && code <= 0x5A ? code + 0x20 : isSpace(code) ? space : code)) return
    } else if (code >= syllableFirst && code <= syllableLast) {
      index++
      for (let at = 0, count = jamoOf(code); at < count; at++) if (!pass(jamo[at]!)) return
    } else {
      let character = String.fromCodePoint(text.codePointAt(index)!)
      index += character.length
      if ((character === 'и' || character === 'И') && text.charCodeAt(index) === breve) {
        character = short
        index++
      }
      for (const letter of spell(character)) if (!pass(letter)) return
    }
  }
}

interface Letter {
  readonly code: number
  readonly marks: number[]
}

function lettersOf(text: string): readonly Letter[] {
  const letters: Letter[] = []
  read(text, (code, mark) => {
    if (!mark) letters.push({ code, marks: [] })
    else letters.at(-1)?.marks.push(code)
    return true
  })
  return letters
}

function begins(name: string, typed: readonly Letter[]): boolean {
  let next = 0
  // The marks that were typed on the letter before and that the name has not shown yet.
  let wanted: readonly number[] = []
  let found = false
  read(name, (code, mark) => {
    if (mark) {
      if (wanted.length > 0) wanted = wanted.filter(other => other !== code)
    } else {
      if (next === 0 && code === space) return true
      const letter = typed[next]!
      if (wanted.length > 0 || letter.code !== code) return false
      wanted = letter.marks
      next++
    }
    found = next === typed.length && wanted.length === 0
    return !found
  })
  return found
}

function beginsWithInitials(name: string, initials: readonly number[]): boolean {
  const text = name.normalize('NFC')
  let next = 0
  for (let index = 0; index < text.length && next < initials.length; index++) {
    const code = initialOf(text.charCodeAt(index))
    if (code < 0) continue
    if (code !== initials[next++]) return false
  }
  return next === initials.length
}

/** Whether names begin with `typed`. A text without a letter begins none. */
export function typedTextMatcher(typed: string): (name: string) => boolean {
  const letters = lettersOf(typed)
  if (letters.length === 0) return () => false
  const initials = initialsOf(typed)
  return name => begins(name, letters) || (initials !== null && beginsWithInitials(name, initials))
}

/** The first character of a text that consists of nothing but this letter, twice or more, or null. */
export function repeatedLetter(typed: string): string | null {
  const [first, ...others] = typed
  if (first === undefined || others.length === 0) return null
  const same = JSON.stringify(lettersOf(first))
  return others.every(other => other === first || JSON.stringify(lettersOf(other)) === same) ? first : null
}
