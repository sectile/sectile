/* Composite evidence: what counts as the beginning of a name, which item a typed text leads to, and when it ends */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createListboxController } from '../../.verification-dist/listbox.js'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { createCheckboxTreeController, createTreeViewController } from '../../.verification-dist/tree-view.js'
import {
  createTypeahead, createTypeaheadSession, findTypeaheadMatch, matchesTypedText, tryCreateTypeahead,
} from '../../.verification-dist/typeahead.js'
import { unwrap } from '../support.mjs'

/** Every key of a text has to lead to the name, not only the last one. */
const keys = (text) => [...text].map((_, index, all) => all.slice(0, index + 1).join(''))

test('a name is found at every key of what people type for it', () => {
  for (const [name, ...texts] of [
    ['École', 'ecole', 'école', 'ÉCOLE', 'E\u0301cole'], ['Élève', 'elève'], ['Łódź', 'lodz', 'łódź', 'łodz'],
    ['Øresund', 'oresund', 'øresund'], ['Đà Nẵng', 'da nang', 'đà nẵng'], ['Ħamrun', 'hamrun'], ['Ðólar', 'dolar'],
    ['Straße', 'strasse', 'straße'], ['STRASSE', 'straße'], ['Æther', 'aether', 'æther'], ['Œuvre', 'oeuvre'], ['ﬁle', 'file'],
    ['İzmir', 'izmir', 'İzmir'], ['Isparta', 'isparta'], ['ΟΔΟΣ', 'οδοσ', 'οδος'], ['Ώρα', 'ωρα'],
    ['Їжак', 'іжак'], ['Ёлка', 'елка', 'ёлка'], ['йод', 'й'], ['ґанок', 'ганок'],
    ['أحمد', 'احمد', 'أحمد'], ['كِتاب', 'كتاب'], ['على', 'علي', 'على'], ['مكتبة', 'مكتبه'], ['مـكتب', 'مكتب'],
    ['שָׁלוֹם', 'שלום'], ['क़लम', 'कलम'], ['ก๋วยเตี๋ยว', 'กวยเตียว', 'ก๋วยเตี๋ยว'], ['น้ำแข็ง', 'น้ำแข็ง'],
    ['がく', 'かく', 'がく', 'ガク'], ['カメラ', 'かめら', 'ｶﾒﾗ'], ['ガス', 'ｶﾞｽ'], ['ちょう', 'ちよう'],
    ['ＡＢＣ', 'abc', 'ＡＢＣ'], ['Abc', 'ａＢｃ'], ['漢字', '漢字'],
    ['\u200eName', 'name'], ['\u2068Name\u2069', 'name'], ['Do\u00adnau', 'donau'], ['❤️ Love', '❤ love'],
    ['  Lemon', 'lemon'], ['New\u00a0York', 'new york'], ['\n  New\n  York', 'new york'], ['New York', 'new  york'],
    ['강남역', 'ㄱㅏㅇㄴㅏㅁㅇㅕㄱ', '강남역', '강ㄴ', 'ㄱㄴㅇ', 'ㄱ ㄴ'], ['강남역'.normalize('NFD'), '강남', 'ㄱㄴㅇ'],
    ['값', 'ㄱㅏㅂㅅ'], ['과일', 'ㄱㅗㅏㅇㅣㄹ'], ['각하', '각하'], ['강가', 'ㄱㄱ'], ['까치', 'ㄲ', '까'], ['3호선', '3ㅎ'],
  ]) for (const text of texts) for (const typed of keys(text)) {
    assert.equal(matchesTypedText(name, typed), true, `${JSON.stringify(typed)} finds ${JSON.stringify(name)}`)
  }
})

test('another letter, and a mark that the name does not have, finds nothing', () => {
  for (const [name, ...texts] of [
    ['echo', 'é'], ['Etat', 'é'], ['Lodz', 'ł'], ['Oslo', 'ø'], ['Dan', 'đ'], ['احمد', 'أ'], ['مكتبه', 'مكتبة'],
    ['かく', 'が'], ['किताब', 'कत'], ['काम', 'कम'], ['กีฬา', 'กฬ'], ['йод', 'и'], ['иод', 'й'], ['Isparta', 'ı'], ['Irmak', 'ı'],
    ['æon', 'ä'], ['saved', 'save '], ['Name', ' ', '\u200e', '', '\u0301', ' name'], ['', 'a'], ['a', 'ab'],
    ['강남역', 'ㅏ', 'ㄲ', 'ㄱㅁ', '간', 'ㄱㄴㅇㅇ'], ['까치', 'ㄱ'], ['닭고기', 'ㄹㄱ'],
  ]) for (const typed of texts) {
    assert.equal(matchesTypedText(name, typed), false, `${JSON.stringify(typed)} does not find ${JSON.stringify(name)}`)
  }
})

test('typing a name as it is written keeps finding it', () => {
  const pool = [...'abcdeéèêëłøđħßæœçñöüäåğışžčřabcxyz АБВйеёїґ أإآبتةىي שלוםךם กขคงาิี่้ำ कखगािी्ं़ かがぱっアガッ 가강닭값과ㄱㅏ 漢字12-']
  let seed = 1
  const random = (count) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % count
  let steps = 0
  for (let round = 0; round < 20_000; round += 1) {
    const name = Array.from({ length: 2 + random(5) }, () => pool[random(pool.length)]).join('').trim()
    // A mark alone, as at the start of these, is no letter that anybody types.
    if (name === '' || /^\p{M}/u.test(name)) continue
    for (const typed of keys(name)) {
      steps += 1
      assert.equal(matchesTypedText(name, typed), true, `${JSON.stringify(typed)} of ${JSON.stringify(name)}`)
    }
  }
  assert.ok(steps > 50_000)
})

test('the table of letters agrees with the default search collation of Unicode', () => {
  const base = new Intl.Collator('en', { usage: 'search', sensitivity: 'base' })
  const accent = new Intl.Collator('en', { usage: 'search', sensitivity: 'accent' })
  const scripts = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Devanagari}\p{Script=Thai}]/u
  const letters = []
  for (let code = 0x21; code < 0xfffe; code += 1) {
    if (code >= 0xd800 && code < 0xf900) continue
    const letter = String.fromCharCode(code)
    if (/\p{L}/u.test(letter) && scripts.test(letter) && letter.toLowerCase() === letter) letters.push(letter)
  }
  letters.sort((left, right) => base.compare(left, right) || accent.compare(left, right))
  // Letters of medieval, phonetic, Vedic and Quranic text and lone iota subscripts, which the table leaves out.
  const rare = /[\u01be\u0250-\u02ff\u037a\u0149\u0199\u0674-\u0678\ua8e0-\ua8ff\u06e5\u06e6\u0870-\u08ff\u1c80-\u1c8a\u1d00-\u1dbf\u2c60-\u2c7f\u31f0-\u31ff\ua640-\ua69f\ua720-\ua7ff\uab30-\uab6f\ufb00-\ufdff\ufe70-\ufeff]/u
  let pairs = 0
  const missed = []
  for (let first = 0; first < letters.length;) {
    let next = first + 1
    for (; next < letters.length && base.compare(letters[first], letters[next]) === 0; next += 1) {
      if (rare.test(letters[first]) || rare.test(letters[next])) continue
      pairs += 1
      if (!matchesTypedText(letters[next], letters[first])) missed.push(`${letters[first]}→${letters[next]}`)
    }
    first = next
  }
  assert.ok(pairs > 400, String(pairs))
  assert.deepEqual(missed, [])
  // The marks of the table are exactly the ones that the collation gives no letter of their own.
  for (let code = 0x300; code < 0xfe30; code += 1) {
    if (code >= 0xac00 && code < 0xf900) continue
    const mark = String.fromCharCode(code)
    if (!/\p{M}/u.test(mark) || code === 0x306) continue
    assert.equal(matchesTypedText(`x${mark}y`, 'xy'), base.compare('', mark) === 0, code.toString(16))
  }
})

/** What the rule says, without a care for cost: all names from the current one on, tried in turn for each form. */
function expected(text, { items, current, eligible = () => true }) {
  const ids = items.ids, place = current === null ? -1 : ids.indexOf(current)
  const from = (start) => ids.map((_, index) => ids[(start + index) % ids.length]).filter(eligible)
  const first = [...text][0], again = [...text].length > 1 && [...text].every((letter) => letter.toLowerCase() === first.toLowerCase())
  const whole = from(Math.max(place, 0)).find((id) => id.toLowerCase().startsWith(text.toLowerCase()))
  const next = from(place + 1).find((id) => id.toLowerCase().startsWith(first.toLowerCase()))
  return (text.length === 1 ? next : whole ?? (again ? next : undefined)) ?? null
}

test('a typed text leads to the item that the rule names, from every place in every list', () => {
  const names = ['a', 'aa', 'ab', 'Ba', 'bb', 'b']
  let cases = 0
  for (let mask = 0; mask < 1 << names.length; mask += 1) {
    const ids = names.filter((_, index) => mask & 1 << index), items = createSequence(ids)
    for (const current of [null, ...ids]) for (const closed of [null, ...ids]) {
      const scope = { items, current, ...(closed === null ? {} : { eligible: (id) => id !== closed }) }
      for (const text of ['a', 'A', 'b', 'aa', 'aA', 'aaa', 'ab', 'bb', 'bbb', 'c', 'cc']) {
        cases += 1
        assert.equal(unwrap(findTypeaheadMatch(text, scope, { textValue: (id) => id })), expected(text, scope),
          JSON.stringify({ text, ids, current, closed }))
      }
    }
  }
  assert.ok(cases > 9_000)
  // No text leads nowhere, although every name begins with it.
  assert.equal(unwrap(findTypeaheadMatch('', { items: createSequence(names), current: 'a' }, { textValue: (id) => id, matches: () => true })), null)
})

test('the same letter finds the names that begin with all of them first, and goes round when there is none', () => {
  const run = (ids, text, session = createTypeaheadSession()) => {
    const search = createTypeahead({ textValue: (id) => id, now: () => 0, session })
    let current = null
    return [...text].map((letter) => {
      const found = search.type({ text: letter }, { items: createSequence(ids), current })
      if (found.ok) current = found.value
      return current
    })
  }
  const days = Array.from({ length: 31 }, (_, index) => String(index + 1))
  assert.deepEqual(run(days, '11'), ['1', '11'], 'the day that was typed, not the one after the first')
  assert.deepEqual(run(['label', 'lemon', 'llama'], 'lla'), ['label', 'llama', 'llama'])
  assert.deepEqual(run(['aaron', 'abby', 'alice'], 'aaaa'), ['aaron', 'aaron', 'abby', 'alice'])
  assert.deepEqual(run(['lemon', 'lime', 'pear'], 'lLl'), ['lemon', 'lime', 'lemon'])
  assert.deepEqual(run(['감자', '고구마', '구두', '배'], 'ㄱㄱㄱ'), ['감자', '고구마', '구두'])
  assert.deepEqual(run(['aardvark', 'abc', 'abd'], 'aar'), ['aardvark', 'aardvark', 'aardvark'])
})

test('a pause ends the text, and only a longer one than the limit', () => {
  let now = 0
  const items = createSequence(['new', 'nut', 'ewe']), search = createTypeahead({ textValue: (id) => id, now: () => now })
  const type = (text, at) => { now = at; return unwrap(search.type({ text }, { items, current: null })) }
  assert.deepEqual([type('n', 0), type('e', 1000)], ['new', 'new'])
  assert.equal(type('n', 2001), 'new')
  assert.equal(type('e', 3002), 'ewe', 'a new text begins')
  assert.equal(type('n', 2000), 'new', 'a clock that was set back ends the text too')
  search.end()
  assert.equal(type('e', 2001), 'ewe')
})

test('Space is text only while a name is being typed, and acts again after it led to nothing', () => {
  const items = createSequence(['New Haven', 'New York', 'Oslo']), search = createTypeahead({ textValue: (id) => id, now: () => 0 })
  const type = (text, acts = false) => search.type({ text, acts }, { items, current: null })
  assert.equal(type(' ', true), null)
  assert.equal(type(' '), null, 'a key without an action begins no text with a space either')
  for (const letter of 'new') type(letter)
  assert.equal(unwrap(type(' ', true)), 'New Haven')
  assert.equal(unwrap(type('y')), 'New York')
  assert.deepEqual([type('x').error.code, type('x').error.details.typed], ['typeahead-no-match', 'new yxx'])
  assert.equal(type(' ', true).error.code, 'typeahead-no-match', 'the first one still belongs to the text')
  assert.equal(type(' ', true), null)
  assert.equal(unwrap(type('o')), 'Oslo', 'and the text begins anew')
})

test('a held key does not make the typed text longer for ever', () => {
  const session = createTypeaheadSession(), search = createTypeahead({ textValue: (id) => id, now: () => 0, session })
  const scope = { items: createSequence(['a', 'ab']), current: null }
  for (let index = 0; index < 1000; index += 1) unwrap(search.type({ text: 'a' }, scope))
  assert.ok(session.text.length <= 256)
})

test('a rule of the application takes the place of the one for all languages, also for a letter typed again', () => {
  const collator = new Intl.Collator('sv', { usage: 'search', sensitivity: 'base' })
  const matches = (name, typed) => collator.compare(name.slice(0, typed.length), typed) === 0
  const scope = { items: createSequence(['Älmhult', 'Alingsås', 'Arboga']), current: null }
  const find = (text, options, more = {}) => unwrap(findTypeaheadMatch(text, { ...scope, ...more }, { textValue: (id) => id, ...options }))
  assert.equal(find('a'), 'Älmhult')
  assert.equal(find('a', { matches }), 'Alingsås', 'a letter of its own in Swedish')
  assert.equal(find('aa', { matches }, { current: 'Alingsås' }), 'Arboga')
})

test('typeahead refuses options that cannot work before anybody types', () => {
  const textValue = (id) => id
  for (const [options, code] of [
    [{}, 'invalid-typeahead-text-value'], [{ textValue, matches: 'a' }, 'invalid-typeahead-matches'],
    [{ textValue, timeoutMs: -1 }, 'invalid-typeahead-timeout'], [{ textValue, timeoutMs: Number.NaN }, 'invalid-typeahead-timeout'],
  ]) assert.equal(tryCreateTypeahead(options).error.code, code)
  const items = createSequence(['a', 'b', 'c'])
  assert.equal(findTypeaheadMatch('c', { items, current: null, maxScan: 2 }, { textValue }).error.code, 'scan-ceiling-reached')
  assert.equal(findTypeaheadMatch('b', { items, current: null, maxScan: 2 }, { textValue }).value, 'b')
  assert.equal(findTypeaheadMatch('b', { items, current: null, maxScan: -1 }, { textValue }).error.code, 'invalid-scan-ceiling')
})

const host = {
  toEvent: (input) => ({ ' ': 'toggle', down: 'next' })[input] ?? null,
  toEffect: (command) => command,
  toText: (input) => (input.length === 1 ? input : null),
  unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-key', message: 'No such key.' }),
}
const treeHost = { ...host, toEvent: (input) => ({ ' ': 'toggle-select', down: 'next' })[input] ?? null }
const nodes = ['Fruit', 'New Pear', 'New Plum', 'Root', 'Vine'].map((id) => ({ id, parentID: id.startsWith('New') ? 'Fruit' : null }))

for (const [name, create] of Object.entries({
  listbox: (options) => createListboxController({ domain: createSequence(nodes.map(({ id }) => id)), ...options }, host),
  tree: (options) => createTreeViewController({ tree: createTree(nodes), defaultExpandedValues: ['Fruit'], ...options }, treeHost),
  'checkbox tree': (options) => createCheckboxTreeController({ tree: createTree(nodes), defaultExpandedValues: ['Fruit'], ...options }, treeHost),
})) test(`${name}: letters and Space find an item, another key ends the text, and Space then acts`, () => {
  const controller = unwrap(create({ typeahead: { textValue: (id) => id, now: () => 0 } }))
  const type = (text) => {
    for (const key of text) controller.handleKeyboardInput(key)
    const { cursor, selection } = controller.getSnapshot().state
    return [cursor.current, selection.selected.length]
  }
  assert.deepEqual(type('new pl'), ['New Plum', 0])
  assert.equal(controller.handleKeyboardInput('x').error.code, 'typeahead-no-match')
  controller.handleKeyboardInput('down')
  assert.deepEqual(type(''), ['Root', 0])
  assert.deepEqual(type(' '), ['Root', 1])
  // A host that sends events itself asks for the event, and gets none for a key that is no text.
  assert.deepEqual(controller.search('v'), { ok: true, value: { type: 'focus', id: 'Vine' } })
  assert.equal(controller.search('down'), null)
  assert.equal(controller.search(' '), null)
  assert.equal(controller.search('?').error.code, 'typeahead-no-match')
  assert.equal(create({ typeahead: { textValue: (id) => id, timeoutMs: -1 } }).error.code, 'invalid-typeahead-timeout')
  assert.equal(unwrap(create({})).search('v'), null)
  assert.equal(unwrap(create({ disabled: true, typeahead: { textValue: (id) => id } })).search('v'), null)
})

test('a tree finds the rows that are shown, passes the ones that are disabled, and keeps the text through new rows', () => {
  const typeahead = { textValue: (id) => id, now: () => 0 }
  const controller = unwrap(createTreeViewController({ tree: createTree(nodes), disabledItems: ['Root'], typeahead }, treeHost))
  assert.equal(controller.handleKeyboardInput('n').error.code, 'typeahead-no-match', 'inside a closed branch')
  controller.handleKeyboardInput('down')
  assert.equal(controller.handleKeyboardInput('r').error.code, 'typeahead-no-match', 'disabled')
  controller.handleKeyboardInput('down')
  unwrap(controller.handleEvent({ type: 'set-expanded', id: 'Fruit', open: true }))
  for (const key of 'new p') controller.handleKeyboardInput(key)
  assert.equal(controller.getSnapshot().state.cursor.current, 'New Pear')
  // The owner shows the tree again, with the same rows and a name function that is made anew.
  unwrap(controller.configure({ tree: createTree(nodes), typeahead: { ...typeahead, textValue: (id) => String(id) } }))
  controller.handleKeyboardInput('l')
  assert.equal(controller.getSnapshot().state.cursor.current, 'New Plum')
})

test('a control that takes the place of another one goes on with its typed text', () => {
  const session = createTypeaheadSession(), typeahead = { textValue: (id) => id, now: () => 0, session }
  const create = (defaultHighlightedValue) => unwrap(createListboxController({
    domain: createSequence(['Ann', 'Dana', 'Diego', 'Ivan']), defaultHighlightedValue, typeahead,
  }, host))
  const first = create(null)
  first.handleKeyboardInput('d')
  const second = create(first.getSnapshot().state.cursor.current)
  second.handleKeyboardInput('i')
  assert.equal(second.getSnapshot().state.cursor.current, 'Diego')
})
