import assert from 'node:assert/strict'
import test from 'node:test'
import { koreaTelPolicies } from '../../.verification-dist/editing/tel-format.js'

const { parse, format } = koreaTelPolicies

test('every supported class parses to the +82 canonical value and displays with hyphens', () => {
  const table = [
    // Mobile 010 with a 4 digit and with a 3 digit middle block.
    ['010-1234-5678', '+821012345678', '010-1234-5678'],
    ['010-234-5678', '+82102345678', '010-234-5678'],
    // Seoul.
    ['02-312-3456', '+8223123456', '02-312-3456'],
    ['02-1234-5678', '+82212345678', '02-1234-5678'],
    // Regional codes, each family at both ends.
    ['031-123-4567', '+82311234567', '031-123-4567'],
    ['033-1234-5678', '+823312345678', '033-1234-5678'],
    ['041-123-4567', '+82411234567', '041-123-4567'],
    ['044-1234-5678', '+824412345678', '044-1234-5678'],
    ['051-212-3456', '+82512123456', '051-212-3456'],
    ['055-1234-5678', '+825512345678', '055-1234-5678'],
    ['061-123-4567', '+82611234567', '061-123-4567'],
    ['064-1234-5678', '+826412345678', '064-1234-5678'],
    // Internet phone.
    ['070-1234-5678', '+827012345678', '070-1234-5678'],
    ['070-123-4567', '+82701234567', '070-123-4567'],
  ]
  for (const [typed, canonical, display] of table) {
    assert.equal(parse(typed), canonical, typed)
    assert.equal(format(canonical), display, canonical)
  }
})

test('the same number parses from every typed form', () => {
  const forms = [
    '01012345678', '010 1234 5678', '010.1234.5678', '(010) 1234-5678', '010/1234/5678', '  010-1234-5678  ',
    '+821012345678', '+82 10-1234-5678', '+82-10-1234-5678', '+82 (0)10 1234 5678', '+82 010 1234 5678', '＋８２ １０ １２３４ ５６７８',
    '０１０－１２３４－５６７８', '０１０ー１２３４ー５６７８', '（０１０）　１２３４　５６７８',
    // Arabic-Indic and Extended Arabic-Indic digits are read as ASCII by the default normalization.
    '٠١٠-١٢٣٤-٥٦٧٨', '۰۱۰ ۱۲۳۴ ۵۶۷۸',
  ]
  for (const typed of forms) assert.equal(parse(typed), '+821012345678', JSON.stringify(typed))
  assert.equal(parse('+82-2-312-3456'), '+8223123456')
  assert.equal(parse('+82 (0)2 312 3456'), '+8223123456')
  assert.equal(parse('(02) 312-3456'), '+8223123456')
})

test('text that is not a supported Korean number shape parses to null', () => {
  const invalid = [
    '', ' ', '-', '+', '+82', '82', '0', '010', '010-1234', '010-12-34', '010-123-456', '02-123-456',
    // Too long.
    '010-1234-56789', '010-12345-6789', '02-1234-56789', '02-12345-6789', '031-1234-56789', '+82 10 1234 56789',
    '+82 2 312 345678901',
    // Unknown, retired or unsupported prefixes.
    '011-123-4567', '016-123-4567', '017-1234-5678', '018-123-4567', '019-1234-5678', '012-123-4567', '020-123-4567',
    '034-123-4567', '045-123-4567', '056-123-4567', '065-123-4567', '071-123-4567', '050-1234-5678', '080-123-4567',
    '00-312-3456', '1588-1234', '02-012-3456', '010-0123-4567', '031-0123-4567', '1566-1234',
    // Not a Korean country code, or no leading zero or plus.
    '+81 3 1234 5678', '+44 20 7946 0000', '+1 212 555 0100', '+8 10 1234 5678', '1012345678', '8210-1234-5678', '2-312-3456',
    '+82 0 0 10 1234 5678', '+82 00 10 1234 5678',
    // Letters and stray characters.
    'abc', '010-1234-ext', '010-1234-5678 x1', '010+1234', '++8210', 'ＡＢＣ', '010-१२३४-५६७८', '📞', '\ud83d010-1234-5678',
    '010\n1234 5678',
  ]
  for (const typed of invalid) assert.equal(parse(typed), null, JSON.stringify(typed))
})

test('format returns values it does not know unchanged', () => {
  const unchanged = [
    '', '0', '010-1234-5678', '01012345678', '+82', '+821', '+8210', '+82101234', '+8210123456', '+821012345', '+82101234567890',
    '+82ab12345678', '+82 10 1234 5678', '+82-10-1234-5678', '+811012345678', '+8201012345678', '+82112345678', '+82341234567',
    '+44 20 7946 0000', 'abc', '+82١٠١٢٣٤٥٦٧٨', '📞',
  ]
  for (const value of unchanged) assert.equal(format(value), value, JSON.stringify(value))
})

test('format then parse returns the canonical value for every generated number', () => {
  let seed = 0x1b873593
  const next = (bound) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % bound
  }
  const codes = ['2', '10', '31', '32', '33', '41', '42', '43', '44', '51', '52', '53', '54', '55', '61', '62', '63', '64', '70']
  for (let round = 0; round < 2_000; round++) {
    const code = codes[next(codes.length)]
    let subscriber = String(1 + next(9))
    for (let index = next(2) === 0 ? 6 : 7; index > 0; index--) subscriber += next(10)
    const national = code + subscriber
    const canonical = `+82${national}`
    assert.equal(parse(`0${national}`), canonical)
    assert.equal(parse(canonical), canonical)
    const display = format(canonical)
    assert.match(display, /^0\d{1,2}-\d{3,4}-\d{4}$/)
    assert.equal(parse(display), canonical, display)
    assert.equal(format(parse(display)), display)
    assert.equal(display.replaceAll('-', ''), `0${national}`)
  }
})

test('a value being typed never throws and only a complete number parses', () => {
  const complete = '010-1234-5678'
  for (let size = 0; size <= complete.length; size++) {
    const prefix = complete.slice(0, size)
    const digits = prefix.replaceAll('-', '')
    // From ten digits on the text is a valid shape (a 3 digit middle block); shorter prefixes are not a number yet.
    assert.equal(parse(prefix), digits.length >= 10 ? `+82${digits.slice(1)}` : null, prefix)
    assert.equal(typeof format(`+82${digits.slice(1)}`), 'string')
  }
  for (const prefix of ['+', '+8', '+82', '+82 ', '+82 (', '+82 (0', '+82 (0)', '+82 (0)1', '+82 (0)10', '0', '00', '1', '١']) {
    assert.equal(parse(prefix), null, prefix)
    assert.equal(format(prefix), prefix)
  }
})

test('10,000 random strings never throw, and every parsed value round-trips through format', () => {
  let seed = 0x9e3779b9
  const next = (bound) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % bound
  }
  const wild = [...'0123456789０１２３４５６７８９+＋- .()/－ー　abc\n📞\ud83d٣']
  const tame = [...'0123456789０１２３４５６７８９- .']
  let parsedCount = 0
  for (let round = 0; round < 10_000; round++) {
    let text = ''
    // Half of the strings start from a valid prefix and continue with digits and separators so that the parsed branch is exercised.
    const units = round % 2 === 0 ? tame : wild
    if (round % 2 === 0) text = ['010', '02', '031', '+82 10', '+82 (0)70', '070'][next(6)]
    for (let length = next(14); length > 0; length--) text += units[next(units.length)]
    const parsed = parse(text)
    assert.ok(parsed === null || typeof parsed === 'string')
    assert.equal(typeof format(text), 'string')
    if (parsed !== null) {
      parsedCount += 1
      assert.match(parsed, /^\+82\d{8,10}$/)
      assert.equal(parse(format(parsed)), parsed)
      assert.equal(parse(parsed), parsed)
    }
  }
  assert.ok(parsedCount > 100, `${parsedCount} parsed`)
})

test('long input is rejected unread and every scan stays linear', () => {
  const started = performance.now()
  for (const text of ['0'.repeat(100_000), '-'.repeat(100_000), '+82'.repeat(40_000), '(('.repeat(50_000), '📞'.repeat(50_000), `010${' '.repeat(100_000)}1234`]) {
    assert.equal(parse(text), null)
  }
  const value = `+82${'1'.repeat(100_000)}`
  assert.equal(format(value), value)
  assert.equal(format('1'.repeat(100_000)), '1'.repeat(100_000))
  assert.ok(performance.now() - started < 250, 'a 100,000 character input is not scanned')
})
