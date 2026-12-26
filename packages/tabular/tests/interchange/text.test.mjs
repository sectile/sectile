import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createTabularDelimitedParser,
  isTabularFormulaText,
  neutralizeTabularFormula,
  parseTabularCSV,
  parseTabularHTMLTable,
  parseTabularTSV,
  restoreTabularFormula,
  serializeTabularCSVRecord,
  serializeTabularHTMLTable,
  serializeTabularTSV,
} from '../../.verification-dist/interchange/interchange.js'

const value = (result) => {
  assert.equal(result.ok, true, JSON.stringify(result))
  return result.value
}

test('TEXT-01: TSV reads quoted fields with tabs, doubled quotes and line breaks, and any line ending', () => {
  assert.deepEqual(value(parseTabularTSV('a\tb\r\nc\td')), [['a', 'b'], ['c', 'd']])
  assert.deepEqual(value(parseTabularTSV('a\tb\rc\td\n')), [['a', 'b'], ['c', 'd']])
  assert.deepEqual(value(parseTabularTSV('"a\tb"\t"say ""hi"""\n"two\nlines"\tx')), [['a\tb', 'say "hi"'], ['two\nlines', 'x']])
  assert.deepEqual(value(parseTabularTSV('a\t\t\n\tb')), [['a', '', ''], ['', 'b']])
  assert.deepEqual(value(parseTabularTSV('')), [])
  assert.deepEqual(value(parseTabularTSV('x')), [['x']])
})

test('TEXT-02: a quote inside plain text and text after a closing quote are kept, not refused', () => {
  assert.deepEqual(value(parseTabularTSV('5" pipe\tb')), [['5" pipe', 'b']])
  assert.deepEqual(value(parseTabularTSV('"a"b\tc')), [['ab', 'c']])
  assert.deepEqual(value(parseTabularTSV('"open\tstill open')), [['open\tstill open']])
})

test('TEXT-03: the streaming parser gives the same records whatever the chunk boundaries, including inside CRLF and quotes', () => {
  const text = 'h1,h2\r\n"a,1","say ""x"""\r\nplain,"two\r\nlines"\r\n'
  const whole = value(parseTabularCSV(text))
  for (let size = 1; size <= text.length; size += 1) {
    const parser = createTabularDelimitedParser(',')
    const records = []
    for (let index = 0; index < text.length; index += size) records.push(...parser.push(text.slice(index, index + size)))
    records.push(...parser.end())
    assert.deepEqual(records, whole, `chunk size ${size}`)
  }
  assert.deepEqual(whole, [['h1', 'h2'], ['a,1', 'say "x"'], ['plain', 'two\r\nlines']])
})

test('TEXT-04: the cell ceiling stops a parse and fails with range-cell-ceiling-exceeded', () => {
  const result = parseTabularTSV('a\tb\nc\td', { maxCells: 3 })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'range-cell-ceiling-exceeded')
  assert.equal(parseTabularTSV('a\tb\nc\td', { maxCells: 4 }).ok, true)
})

test('TEXT-05: TSV and CSV writers quote only what needs it and round-trip through the readers', () => {
  const matrix = [['plain', 'tab\there', 'say "hi"'], ['two\nlines', 12, null], [true, '', 'x']]
  const tsv = serializeTabularTSV(matrix)
  assert.equal(tsv, 'plain\t"tab\there"\t"say ""hi"""\n"two\nlines"\t12\t\ntrue\t\tx')
  assert.deepEqual(value(parseTabularTSV(tsv)), [['plain', 'tab\there', 'say "hi"'], ['two\nlines', '12', ''], ['true', '', 'x']])
  assert.equal(serializeTabularCSVRecord(['a,b', 'c"d', 'e']), '"a,b","c""d",e')
  assert.equal(serializeTabularCSVRecord([1, null, false]), '1,,false')
})

test('a column of one keeps its empty cells in tab-separated and comma-separated text', () => {
  const values = ['', 'a', null, 'b\n']
  for (let length = 1; length <= 4; length += 1) {
    for (let code = 0; code < values.length ** length; code += 1) {
      const matrix = Array.from({ length }, (_, row) => [values[Math.floor(code / values.length ** row) % values.length]])
      const expected = matrix.map(([cell]) => [cell ?? ''])
      const tsv = serializeTabularTSV(matrix)
      if (tsv !== '') assert.deepEqual(value(parseTabularTSV(tsv)), expected, JSON.stringify(tsv))
      const csv = matrix.map((record) => serializeTabularCSVRecord(record)).join('\r\n')
      assert.deepEqual(value(parseTabularCSV(csv)), expected, JSON.stringify(csv))
    }
  }
})

test('TEXT-06: CSV neutralizes text a spreadsheet reads as a formula, including full-width signs, and leaves numbers', () => {
  for (const start of ['=', '+', '-', '@', '\t', '\r', '＝', '＋', '－', '＠']) {
    assert.equal(isTabularFormulaText(`${start}1`), true, JSON.stringify(start))
    assert.equal(serializeTabularCSVRecord([`${start}SUM(A1)`]), `"'${start}SUM(A1)"`)
  }
  assert.equal(serializeTabularCSVRecord(['=1+1', 'safe']), '"\'=1+1",safe')
  assert.equal(serializeTabularCSVRecord([-5, '5-5']), '-5,5-5')
  assert.equal(serializeTabularCSVRecord(['=1+1'], { neutralize: false }), '=1+1')
  assert.equal(neutralizeTabularFormula('hello'), 'hello')
  assert.equal(neutralizeTabularFormula('@user'), "'@user")
  assert.equal(restoreTabularFormula("'=1+1"), '=1+1')
  assert.equal(restoreTabularFormula("'quoted"), "'quoted")
  assert.equal(restoreTabularFormula('=1+1'), '=1+1')
})

test('TEXT-06b: leading whitespace and control characters do not hide a formula, and restoring follows the same rule', () => {
  for (const text of [' =1+1', '  +A1', ' -1', '　＝1', '​@x', '\u0001=1', ' \t1']) {
    assert.equal(isTabularFormulaText(text), true, JSON.stringify(text))
    assert.equal(serializeTabularCSVRecord([text]), `"'${text}"`)
    assert.equal(restoreTabularFormula(neutralizeTabularFormula(text)), text)
  }
  for (const text of [' hello', '  5-5', '　text', ' ', '']) assert.equal(isTabularFormulaText(text), false, JSON.stringify(text))
})

test('TEXT-06c: a text comes back as it was, also one that starts with a quote of its own', () => {
  const parts = ["'", '=', '-', ' ', '\t', 'x', '"', ',']
  const texts = [''], out = []
  for (let length = 0; length < 4; length += 1) {
    const longer = texts.filter((text) => text.length === length).flatMap((text) => parts.map((part) => text + part))
    texts.push(...longer)
  }
  for (const text of texts) {
    const safe = neutralizeTabularFormula(text)
    if (restoreTabularFormula(safe) !== text || isTabularFormulaText(safe)) out.push(text)
  }
  assert.deepEqual(out, [])
  assert.equal(serializeTabularCSVRecord(["'=1", "'quoted"]), '"\'\'=1",\'quoted')
})

test('TEXT-07: the HTML table writer escapes text and writes line breaks as br', () => {
  assert.equal(
    serializeTabularHTMLTable([['<b>&"x"</b>', 'a\nb', 3]], { header: ['Name', 'Note'] }),
    '<table><thead><tr><th>Name</th><th>Note</th></tr></thead><tbody><tr><td>&lt;b&gt;&amp;&quot;x&quot;&lt;/b&gt;</td><td>a<br>b</td><td>3</td></tr></tbody></table>',
  )
})

test('TEXT-08: the HTML table reader tolerates wrappers, attributes, entities, colspan, comments, styles and nested tables', () => {
  const html = `<html><body><!--StartFragment--><style>td { color: red }</style>
    <table border="1" data-x='a>b'><colgroup><col></colgroup>
      <tr><th colspan=2>Head &amp; tail</th><th>C</th></tr>
      <tr><td>one<br>two</td><td> spaced   out </td><td><table><tr><td>inner</td></tr></table></td></tr>
      <tr><td>&lt;x&gt;&#65;&#x42;&nbsp;z</td></tr>
    </table><!--EndFragment--></body></html>`
  assert.deepEqual(value(parseTabularHTMLTable(html)), [
    ['Head & tail', '', 'C'],
    ['one\ntwo', 'spaced out', 'inner'],
    ['<x>AB z'],
  ])
  // Only the attribute itself is a span, not one that ends with its name or a value that mentions it.
  for (const [attributes, cells] of [
    ['data-colspan="3"', 1], ['title="colspan=3"', 1], ['colspan', 1], ['colspan="x"', 1], ['colspan="0"', 1],
    ["class=wide COLSPAN = '3'", 3], ['title="a b" colspan=3 rowspan=2', 3],
  ]) assert.equal(value(parseTabularHTMLTable(`<table><tr><td ${attributes}>a</td></tr></table>`))[0].length, cells, attributes)
  assert.deepEqual(value(parseTabularHTMLTable('<p>no table</p>')), [])
  assert.deepEqual(value(parseTabularHTMLTable('<table><tr><td>a<td>b<tr><td>c')), [['a', 'b'], ['c']])
  assert.deepEqual(value(parseTabularHTMLTable('<TABLE><TR><TD>Up</TD></TR></TABLE><table><tr><td>second</td></tr></table>')), [['Up']])
})

test('TEXT-09: the HTML table reader keeps its cost linear on hostile input and honors the cell ceiling', () => {
  const hostile = `<table><tr>${'<td '.repeat(20_000)}`
  const start = performance.now()
  parseTabularHTMLTable(hostile)
  parseTabularHTMLTable(`<table><tr><td>${'<'.repeat(50_000)}</td></tr></table>`)
  assert.ok(performance.now() - start < 1_000)
  const many = `<table>${'<tr><td>a</td><td>b</td></tr>'.repeat(10)}</table>`
  assert.equal(parseTabularHTMLTable(many, { maxCells: 19 }).error?.code, 'range-cell-ceiling-exceeded')
  assert.equal(parseTabularHTMLTable(many, { maxCells: 20 }).ok, true)
  assert.equal(parseTabularHTMLTable(`<table><tr><td colspan="9999">x</td></tr></table>`, { maxCells: 100 }).error?.code, 'range-cell-ceiling-exceeded')
})

test('TEXT-10: the HTML writer and reader round-trip text, quotes and line breaks', () => {
  const matrix = [['a < b', 'say "hi" & bye', 'line1\nline2'], ['', ' ', 'x']]
  const html = serializeTabularHTMLTable(matrix)
  assert.deepEqual(value(parseTabularHTMLTable(html)), [['a < b', 'say "hi" & bye', 'line1\nline2'], ['', '', 'x']])
})
