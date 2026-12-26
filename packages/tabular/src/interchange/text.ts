import { fail, ok } from '../foundation.js'
import type { TabularResult, TabularWireValue } from '../tabular.contracts.js'

/** Records of text fields, as a spreadsheet, a CSV file or a clipboard holds them. Records may differ in length. */
export type TabularTextMatrix = readonly (readonly string[])[]

export type TabularDelimiter = ',' | '\t'

/**
 * Reads delimited text one chunk at a time, so a source that arrives in pieces never has to be held whole.
 * `push` returns the records the chunk completed and `end` the one still open. Memory is the open record plus
 * one chunk's completed records, whatever the input size.
 */
export interface TabularDelimitedParser {
  push(chunk: string): readonly (readonly string[])[]
  end(): readonly (readonly string[])[]
  /** True once more than `maxCells` fields were read; the parser then drops everything it is given. */
  readonly exceeded: boolean
}

const QUOTE = 34
const LF = 10
const CR = 13

const Start = 0
const Plain = 1
const Quoted = 2
const QuoteInQuoted = 3
const AfterQuote = 4
type State = typeof Start | typeof Plain | typeof Quoted | typeof QuoteInQuoted | typeof AfterQuote

/** The record of a line with nothing on it. A line that is one empty quoted field gives a record of its own. */
export const BLANK_LINE: readonly string[] = Object.freeze([''])

/**
 * A tolerant RFC 4180 reader: a field may be quoted, a quote inside a quoted field doubles, a quoted field may
 * hold the delimiter and line breaks, and a record ends at LF, CR or CRLF. A quote inside an unquoted field is
 * kept as text, as spreadsheets write it, and text after a closing quote is kept rather than refused.
 * Cost: O(input), one slice per run of plain text.
 */
export function createTabularDelimitedParser(delimiter: TabularDelimiter, maxCells: number = Number.MAX_SAFE_INTEGER): TabularDelimitedParser {
  const separator = delimiter.charCodeAt(0)
  let state: State = Start
  let field = ''
  let record: string[] = []
  let cells = 0
  let skipLineFeed = false
  let exceeded = false

  const endField = (): void => {
    record.push(field)
    field = ''
    state = Start
    cells += 1
    if (cells > maxCells) exceeded = true
  }
  const endRecord = (out: (readonly string[])[]): void => {
    const blank = record.length === 0 && field === '' && (state === Start || state === Plain)
    endField()
    out.push(blank ? BLANK_LINE : record)
    record = []
  }

  return {
    push(chunk: string): readonly (readonly string[])[] {
      const out: (readonly string[])[] = []
      if (exceeded) return out
      const length = chunk.length
      let index = 0
      if (skipLineFeed) {
        skipLineFeed = false
        if (length > 0 && chunk.charCodeAt(0) === LF) index = 1
      }
      while (index < length && !exceeded) {
        if (state === Quoted) {
          const quote = chunk.indexOf('"', index)
          if (quote === -1) { field += chunk.slice(index); index = length; break }
          field += chunk.slice(index, quote)
          index = quote + 1
          state = QuoteInQuoted
          continue
        }
        if (state === QuoteInQuoted) {
          if (chunk.charCodeAt(index) === QUOTE) { field += '"'; index += 1; state = Quoted; continue }
          state = AfterQuote
        }
        if (state === Start) {
          if (chunk.charCodeAt(index) === QUOTE) { index += 1; state = Quoted; continue }
          state = Plain
        }
        // Plain text or the tail after a closing quote: take the run up to the next delimiter or line break.
        let end = index
        while (end < length) {
          const code = chunk.charCodeAt(end)
          if (code === separator || code === LF || code === CR) break
          end += 1
        }
        if (end > index) { field += chunk.slice(index, end); index = end }
        if (index >= length) break
        const code = chunk.charCodeAt(index)
        index += 1
        if (code === separator) endField()
        else {
          endRecord(out)
          if (code === CR) {
            if (index < length) { if (chunk.charCodeAt(index) === LF) index += 1 }
            else skipLineFeed = true
          }
        }
      }
      return out
    },
    end(): readonly (readonly string[])[] {
      const out: (readonly string[])[] = []
      if (exceeded) return out
      // Input that ends right after a line break has no record left; anything else, even an open quote, ends one.
      if (state === Start && record.length === 0 && field === '') return out
      endRecord(out)
      return out
    },
    get exceeded(): boolean { return exceeded },
  }
}

function parseWhole(text: string, delimiter: TabularDelimiter, maxCells: number): TabularResult<TabularTextMatrix> {
  if (typeof text !== 'string') return fail('transition-rejection', 'invalid-interchange-options', 'Delimited text must be a string.')
  const parser = createTabularDelimitedParser(delimiter, maxCells)
  const records = parser.push(text)
  const rest = parser.end()
  if (parser.exceeded) {
    return fail('resource-rejection', 'range-cell-ceiling-exceeded', 'The text holds more cells than the ceiling allows.', { ceiling: maxCells })
  }
  return ok(rest.length === 0 ? records : [...records, ...rest])
}

/**
 * Reads tab-separated text as the clipboard carries it: quoted fields with tabs, line breaks and doubled quotes,
 * and records ended by LF, CR or CRLF. Fails with `range-cell-ceiling-exceeded` beyond `maxCells` fields.
 */
export function parseTabularTSV(text: string, details?: { readonly maxCells?: number }): TabularResult<TabularTextMatrix> {
  return parseWhole(text, '\t', details?.maxCells ?? Number.MAX_SAFE_INTEGER)
}

/** Reads comma-separated text as RFC 4180 writes it. Fails with `range-cell-ceiling-exceeded` beyond `maxCells` fields. */
export function parseTabularCSV(text: string, details?: { readonly maxCells?: number }): TabularResult<TabularTextMatrix> {
  return parseWhole(text, ',', details?.maxCells ?? Number.MAX_SAFE_INTEGER)
}

/** The text of a value in a text format: nothing for null, the value for text, numbers and booleans, JSON for the rest. */
export function formatTabularText(value: TabularWireValue | undefined): string {
  if (value === null || value === undefined) return ''
  return typeof value === 'string' ? value : typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function quoted(text: string): string { return `"${text.replaceAll('"', '""')}"` }

/** Whether a field needs quotes: it holds the delimiter, a quote or a line break. */
function needsQuotes(text: string, delimiter: TabularDelimiter): boolean {
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    if (code === QUOTE || code === LF || code === CR || code === delimiter.charCodeAt(0)) return true
  }
  return false
}

/**
 * Writes values as tab-separated text, with LF between the records. A field is quoted only when it has to be, so a
 * spreadsheet reads back the same cells: a last record that is one empty field would otherwise read as the line
 * break of the record before it. Values are not neutralized: pasted into a spreadsheet, a copied
 * formula is the value the person copied. Cost: O(characters).
 */
export function serializeTabularTSV(matrix: readonly (readonly TabularWireValue[])[]): string {
  const lines = new Array<string>(matrix.length)
  for (let row = 0; row < matrix.length; row += 1) {
    const values = matrix[row]!
    const fields = new Array<string>(values.length)
    for (let column = 0; column < values.length; column += 1) {
      const text = formatTabularText(values[column])
      fields[column] = needsQuotes(text, '\t') ? quoted(text) : text
    }
    lines[row] = fields.join('\t')
  }
  const last = matrix.length - 1
  if (last > 0 && matrix[last]!.length === 1 && lines[last] === '') lines[last] = '""'
  return lines.join('\n')
}

const FORMULA_STARTS: ReadonlySet<string> = new Set(['=', '+', '-', '@', '\t', '\r', '＝', '＋', '－', '＠'])

const LEADING_BLANK = /[\s\p{Cc}\p{Cf}]/u

/** Whether the text from `from` reads as a formula once leading whitespace and control characters are skipped. Cost: O(leading blanks). */
function formulaFrom(text: string, from: number): boolean {
  for (let index = from; index < text.length; index += 1) {
    const character = text[index]!
    if (FORMULA_STARTS.has(character)) return true
    if (!LEADING_BLANK.test(character)) return false
  }
  return false
}

/**
 * Whether a spreadsheet may read text as a formula: its first character after any leading whitespace and control
 * characters is `=`, `+`, `-`, `@` or the full-width form of one of the four signs, or it has a tab or a carriage
 * return in that leading run (OWASP, CSV injection).
 */
export function isTabularFormulaText(text: string): boolean {
  return formulaFrom(text, 0)
}

/** Whether formula-like text follows the single quotes that a text starts with. */
function isQuotedFormula(text: string): boolean {
  let start = 0
  while (text.charCodeAt(start) === 39) start += 1
  return start > 0 && formulaFrom(text, start)
}

/**
 * The text with a single quote in front when a spreadsheet could read it as a formula, which makes it text. A text
 * that has such a quote of its own gets one more, so that `restoreTabularFormula` gives back every text as it was.
 */
export function neutralizeTabularFormula(text: string): string {
  return isTabularFormulaText(text) || isQuotedFormula(text) ? `'${text}` : text
}

/** The inverse of `neutralizeTabularFormula`: drops the single quote an export put in front of a formula-like text. */
export function restoreTabularFormula(text: string): string {
  return isQuotedFormula(text) ? text.slice(1) : text
}

/** One CSV record as RFC 4180 writes it, without its line break. Neutralized text is always quoted, and so is a record of one empty field, which would read as a blank line. */
export function serializeTabularCSVRecord(values: readonly TabularWireValue[], details?: { readonly neutralize?: boolean }): string {
  const neutralize = details?.neutralize !== false
  const fields = new Array<string>(values.length)
  for (let column = 0; column < values.length; column += 1) {
    const value = values[column]
    // Only text can be read as a formula; a number the table holds is a number.
    const text = formatTabularText(value), safe = neutralize && typeof value === 'string' ? neutralizeTabularFormula(text) : text
    fields[column] = safe !== text || needsQuotes(safe, ',') ? quoted(safe) : safe
  }
  return fields.length === 1 && fields[0] === '' ? '""' : fields.join(',')
}

const HTML_ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function escapeHTML(text: string): string {
  return text.replace(/[&<>"']/gu, (character) => HTML_ESCAPES[character]!).replace(/\r\n?|\n/gu, '<br>')
}

/**
 * Writes values as an HTML table, text escaped and line breaks as `<br>`. A header row goes in a `thead`.
 * Cost: O(characters).
 */
export function serializeTabularHTMLTable(
  matrix: readonly (readonly TabularWireValue[])[],
  details?: { readonly header?: readonly string[] },
): string {
  const parts: string[] = ['<table>']
  const header = details?.header
  if (header !== undefined) parts.push(`<thead><tr>${header.map((label) => `<th>${escapeHTML(label)}</th>`).join('')}</tr></thead>`)
  parts.push('<tbody>')
  for (const values of matrix) {
    const cells = new Array<string>(values.length)
    for (let column = 0; column < values.length; column += 1) cells[column] = `<td>${escapeHTML(formatTabularText(values[column]))}</td>`
    parts.push(`<tr>${cells.join('')}</tr>`)
  }
  parts.push('</tbody></table>')
  return parts.join('')
}

function trimLine(line: string): string {
  let start = 0
  let end = line.length
  while (start < end && line.charCodeAt(start) === 32) start += 1
  while (end > start && line.charCodeAt(end - 1) === 32) end -= 1
  return start === 0 && end === line.length ? line : line.slice(start, end)
}

/** Drops the spaces at both ends of every line, in one pass; a regular expression would rescan long runs of spaces. */
function trimLines(text: string): string {
  return text.indexOf('\n') === -1 ? trimLine(text) : text.split('\n').map(trimLine).join('\n')
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decodeEntities(text: string): string {
  if (!text.includes('&')) return text
  return text.replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,8});/giu, (match, name: string) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10)
      return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? (code === 0xa0 ? ' ' : String.fromCodePoint(code)) : match
    }
    return NAMED_ENTITIES[name.toLowerCase()] ?? match
  })
}

// A tag keeps its quoted attribute values whole, so a `>` inside one does not end it. Outside quotes an attempt
// stops at the next `<`, so text full of `<` fails each attempt within a few characters instead of scanning to the end.
const HTML_TOKEN = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'<])*)>|[^<]+|</gu
const HTML_RAW_TEXT: ReadonlySet<string> = new Set(['script', 'style'])
const MAX_COLUMN_SPAN = 1_000
// One attribute after another, each with its value, so that a name or a value that only mentions `colspan` is passed over.
const HTML_ATTRIBUTE = /([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/gu

function readColumnSpan(attributes: string): number {
  if (!/colspan/iu.test(attributes)) return 1
  for (const [, name, double, single, bare] of attributes.matchAll(HTML_ATTRIBUTE)) {
    if (name!.toLowerCase() !== 'colspan') continue
    const span = Number.parseInt(double ?? single ?? bare ?? '', 10)
    return Number.isNaN(span) ? 1 : Math.min(MAX_COLUMN_SPAN, Math.max(1, span))
  }
  return 1
}

/**
 * Reads the first table of an HTML fragment or document, the way a browser or a spreadsheet puts it on the
 * clipboard. It looks only for the table's own rows and cells, so the `html` and `body` wrapper, the
 * `StartFragment` comments, styles, colgroups and any attribute a browser added are ignored; a nested table is
 * read as the text of its cell. Whitespace collapses as a browser renders it, `<br>` is a line break, a
 * `colspan` leaves empty cells behind, and a row span is not expanded. Fails with `range-cell-ceiling-exceeded`
 * beyond `maxCells` cells. Cost: O(input).
 */
export function parseTabularHTMLTable(html: string, details?: { readonly maxCells?: number }): TabularResult<TabularTextMatrix> {
  if (typeof html !== 'string') return fail('transition-rejection', 'invalid-interchange-options', 'HTML must be a string.')
  const maxCells = details?.maxCells ?? Number.MAX_SAFE_INTEGER
  const rows: string[][] = []
  let depth = 0
  let row: string[] | null = null
  let cell: string | null = null
  let span = 1
  let cells = 0
  let done = false

  const flushCell = (): boolean => {
    if (cell === null || row === null) { cell = null; return true }
    row.push(trimLines(cell))
    cells += 1
    for (let extra = 1; extra < span; extra += 1) { row.push(''); cells += 1 }
    cell = null
    span = 1
    return cells <= maxCells
  }
  const flushRow = (): boolean => {
    const kept = flushCell()
    if (row !== null) { rows.push(row); row = null }
    return kept
  }

  HTML_TOKEN.lastIndex = 0
  while (!done && HTML_TOKEN.lastIndex < html.length) {
    const at = HTML_TOKEN.lastIndex
    if (html.charCodeAt(at) === 60 && html.startsWith('<!--', at)) {
      // A comment ends at its first `-->`, or at the end of the input when it never closes.
      const close = html.indexOf('-->', at + 4)
      HTML_TOKEN.lastIndex = close === -1 ? html.length : close + 3
      continue
    }
    const token = HTML_TOKEN.exec(html)
    if (token === null) break
    const [text, slash, rawName, attributes] = token
    if (rawName === undefined) {
      // Text or a stray `<`. Only text inside a cell of the first table counts.
      if (cell !== null && depth >= 1) cell += text === '<' ? '<' : decodeEntities(text.replace(/[\t\n\r\f ]+/gu, ' '))
      continue
    }
    const name = rawName.toLowerCase()
    const closing = slash === '/'
    if (!closing && HTML_RAW_TEXT.has(name)) {
      const close = new RegExp(`</${name}\\s*>`, 'iu')
      const rest = html.slice(HTML_TOKEN.lastIndex)
      const match = close.exec(rest)
      HTML_TOKEN.lastIndex = match === null ? html.length : HTML_TOKEN.lastIndex + match.index + match[0].length
      continue
    }
    if (name === 'table') {
      if (!closing) { depth += 1; continue }
      depth -= 1
      if (depth === 0) { if (!flushRow()) return tooManyCells(maxCells); done = true }
      continue
    }
    if (depth !== 1) {
      // Inside a nested table only its text matters, and a line break keeps its place.
      if (name === 'br' && cell !== null) cell += '\n'
      continue
    }
    if (name === 'tr') {
      if (!flushRow()) return tooManyCells(maxCells)
      if (!closing) row = []
    } else if (name === 'td' || name === 'th') {
      if (!flushCell()) return tooManyCells(maxCells)
      if (!closing) {
        row ??= []
        cell = ''
        span = readColumnSpan(attributes ?? '')
      }
    } else if (name === 'br' && cell !== null) cell += '\n'
  }
  if (!done && !flushRow()) return tooManyCells(maxCells)
  return ok(rows)
}

function tooManyCells(maxCells: number): TabularResult<never> {
  return fail('resource-rejection', 'range-cell-ceiling-exceeded', 'The table holds more cells than the ceiling allows.', { ceiling: maxCells })
}
