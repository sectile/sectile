import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeTelText } from '../../.verification-dist/editing/tel-text.js'

const canonical = (text, options) => {
  const result = normalizeTelText(text, options)
  return result.ok ? result.value : `${result.error.code}`
}

test('typed telephone text normalizes to a canonical digit string', () => {
  const table = [
    ['010-1234-5678', '01012345678'],
    ['010 1234 5678', '01012345678'],
    ['010.1234.5678', '01012345678'],
    ['+82 10-1234-5678', '+821012345678'],
    ['+82-2-312-3456', '+8223123456'],
    ['02-312-3456', '023123456'],
    ['(02) 312-3456', '023123456'],
    ['051/212/3456', '0512123456'],
    ['  +82 10 1234 5678  ', '+821012345678'],
    ['(+82) 10 1234 5678', '+821012345678'],
    ['0101234 5678', '01012345678'],
    ['010‐1234–5678―', '01012345678'],
    ['０１０－１２３４－５６７８', '01012345678'],
    ['＋８２ １０ １２３４ ５６７８', '+821012345678'],
    // A Japanese or Chinese IME types the fullwidth forms of the separators.
    ['（０３）　１２３４－５６７８', '0312345678'],
    ['０９０ー１２３４ー５６７８', '09012345678'],
    ['０９０．１２３４．５６７８', '09012345678'],
    ['０５１／２１２／３４５６', '0512123456'],
    ['　010', '010'],
    ['＋（８１）　３－１２３４－５６７８', '+81312345678'],
    ['010-1234-5678', '01012345678'],
    // Trunk prefixes belong to a region-aware policy, so the default keeps the typed zero.
    ['+44 (0)20 7946 0000', '+4402079460000'],
    ['001', '001'],
    ['+123', '+123'],
    ['0'.repeat(15), '0'.repeat(15)],
    // Arabic-Indic and Extended Arabic-Indic digits (Arabic, Persian and Urdu keyboards) map to ASCII, as libphonenumber does.
    ['٠١٠-١٢٣٤-٥٦٧٨', '01012345678'],
    ['٠١٢٣٤٥٦٧٨٩', '0123456789'],
    ['۰۱۲۳۴۵۶۷۸۹', '0123456789'],
    ['+۹۸ ۹۱۲ ۳۴۵ ۶۷۸۹', '+989123456789'],
    ['＋٩٦٦ ٥٠ ١٢٣ ٤٥٦٧', '+966501234567'],
    ['۰۹۱۲-123-۴۵۶۷', '09121234567'],
    // A number copied from a page or a contact list, with narrow spaces, a minus sign or invisible direction marks.
    ['010\u22121234\u22125678', '01012345678'],
    ['010\u202f1234\u20095678', '01012345678'],
    ...['\u061c', '\u200e', '\u200f', '\u202a', '\u202e', '\u2066', '\u2069'].map((mark) => [`${mark}+82 10-1234-5678\u202c`, '+821012345678']),
  ]
  for (const [text, expected] of table) assert.equal(canonical(text), expected, JSON.stringify(text))
})

test('invalid telephone text reports the first violation in scan order', () => {
  const table = [
    ['', 'empty'],
    ['abc', 'invalid-characters'],
    ['010-1234-ext', 'invalid-characters'],
    ['010 1234 5678 x12', 'invalid-characters'],
    ['010+1234', 'invalid-characters'],
    ['++8210', 'invalid-characters'],
    ['+82+10', 'invalid-characters'],
    ['82+', 'invalid-characters'],
    ['010\n1234', 'invalid-characters'],
    ['010\t1234', 'invalid-characters'],
    // Other fullwidth forms are not tolerated, nor are the neighbors of the Arabic digit ranges.
    ['０１０＿１２３４', 'invalid-characters'],
    ['０１０＃１２３４', 'invalid-characters'],
    ['010・1234', 'invalid-characters'],
    ['010-١٢٣٤٪', 'invalid-characters'],
    ['010-١٢٣٤٫٥', 'invalid-characters'],
    ['010-ٟ123', 'invalid-characters'],
    ['010-٪123', 'invalid-characters'],
    ['010-ۯ123', 'invalid-characters'],
    ['010-ۺ123', 'invalid-characters'],
    // Digits of other scripts stay outside the default policy (Devanagari, Bengali, Thai).
    ['010-१२३४', 'invalid-characters'],
    ['010-১২৩৪', 'invalid-characters'],
    ['010-๑๒๓๔', 'invalid-characters'],
    // Neighbors of the direction marks: joiners, a line separator and a paragraph separator.
    ...['\u200d', '\u2028', '\u2029', '\u2065', '\u206a'].map((mark) => [`010${mark}1234`, 'invalid-characters']),
    ['📞010', 'invalid-characters'],
    ['010📞', 'invalid-characters'],
    ['\ud83d010', 'invalid-characters'],
    ['010-１２３４-ＡＢＣ', 'invalid-characters'],
    ['+', 'too-short'],
    ['12', 'too-short'],
    ['- - -', 'too-short'],
    ['1'.repeat(16), 'too-long'],
    ['+' + '1'.repeat(16), 'too-long'],
    ['1'.repeat(16) + 'x', 'too-long'],
    ['x' + '1'.repeat(16), 'invalid-characters'],
  ]
  for (const [text, code] of table) assert.equal(canonical(text), code, JSON.stringify(text))
})

test('the digit bounds and the code-unit ceiling are configurable and validated', () => {
  assert.equal(canonical('12', { minDigits: 2 }), '12')
  assert.equal(canonical('123', { minDigits: 4 }), 'too-short')
  assert.equal(canonical('1234567', { maxDigits: 6 }), 'too-long')
  assert.equal(canonical('1-2-3-4', { maxCodeUnits: 6 }), 'too-long')
  assert.equal(canonical('1-2-3-4', { maxCodeUnits: 7 }), '1234')
  for (const options of [{ minDigits: 0 }, { minDigits: 1.5 }, { maxDigits: 2 }, { maxCodeUnits: 0 }, { maxCodeUnits: Number.NaN }, { maxDigits: Infinity }]) {
    assert.equal(canonical('12345', options), 'invalid-options', JSON.stringify(options))
  }
  assert.equal(canonical(12345), 'invalid-characters')
  assert.equal(canonical(null), 'invalid-characters')
})

test('input over the code-unit ceiling is rejected as a resource rejection without a scan', () => {
  const sizes = [65, 1_000, 1_000_000]
  for (const size of sizes) {
    for (const text of ['0'.repeat(size), '-'.repeat(size), '+'.repeat(size), '📞'.repeat(size)]) {
      const result = normalizeTelText(text)
      assert.equal(result.ok, false)
      assert.equal(result.error.code, 'too-long')
      assert.equal(result.error.class, 'resource-rejection')
      assert.deepEqual(result.error.details, { length: text.length, maxCodeUnits: 64 })
    }
  }
  // The ceiling counts code units, so the longest accepted separators-only run is still read once.
  assert.equal(canonical('-'.repeat(64)), 'too-short')
  assert.equal(canonical('-'.repeat(61) + '123'), '123')
})

test('canonical values survive any mix of accepted separators and fullwidth digits', () => {
  let seed = 0x2f6e2b1
  const next = (bound) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % bound
  }
  const separators = [' ', '-', '.', '(', ')', '/', ' ', '‐', '‒', '―', '－']
  for (let round = 0; round < 500; round++) {
    const length = 3 + next(13)
    let digits = ''
    for (let index = 0; index < length; index++) digits += next(10)
    const leadingPlus = next(2) === 0
    let typed = leadingPlus ? (next(2) === 0 ? '+' : '＋') : ''
    for (const digit of digits) {
      if (typed.length < 44 && next(3) === 0) typed += separators[next(separators.length)]
      typed += next(4) === 0 ? String.fromCharCode(0xff10 + Number(digit)) : digit
    }
    assert.equal(canonical(typed), `${leadingPlus ? '+' : ''}${digits}`, JSON.stringify(typed))
    // Normalizing a canonical value is idempotent.
    assert.equal(canonical(canonical(typed)), canonical(typed))
  }
})
