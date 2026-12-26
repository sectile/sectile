import type { TabularColumnID } from '../tabular.contracts.js'
import type { TabularExportAdapter, TabularExportColumn } from './export.js'
import type { TabularImportAdapter, TabularImportRecord } from './import.js'
import { BLANK_LINE, createTabularDelimitedParser, restoreTabularFormula, serializeTabularCSVRecord } from './text.js'

export interface TabularCSVExportOptions {
  /** Receives the CSV text a chunk at a time, awaited. Without it the adapter keeps the text and returns it whole. */
  readonly sink?: (text: string) => void | Promise<void>
  /** Writes the column labels first. Defaults to true. */
  readonly header?: boolean
  /** Puts a single quote before text a spreadsheet could read as a formula (OWASP). Defaults to true. */
  readonly neutralize?: boolean
}

export interface TabularCSVExportResult {
  /** Records written, the header excluded. */
  readonly rowCount: number
  /** The whole CSV, or null when a sink took it. */
  readonly text: string | null
}

/**
 * The reference export adapter: RFC 4180 CSV, records ended by CRLF, fields quoted when they hold a comma, a quote
 * or a line break. Text a spreadsheet could take for a formula is neutralized and quoted; numbers are left alone.
 * With a `sink` nothing is kept, so an export's memory stays at one chunk.
 */
export function createTabularCSVExportAdapter(options?: TabularCSVExportOptions): TabularExportAdapter<TabularCSVExportResult> {
  const sink = options?.sink
  const neutralize = options?.neutralize !== false
  const parts: string[] = []
  let rowCount = 0
  const emit = async (text: string): Promise<void> => {
    if (sink === undefined) parts.push(text)
    else await sink(text)
  }
  return {
    async begin(columns: readonly TabularExportColumn[]): Promise<void> {
      parts.length = 0
      rowCount = 0
      if (options?.header !== false) await emit(`${serializeTabularCSVRecord(columns.map((column) => column.label), { neutralize })}\r\n`)
    },
    async write(rows): Promise<void> {
      let text = ''
      for (const row of rows) text += `${serializeTabularCSVRecord(row.values, { neutralize })}\r\n`
      rowCount += rows.length
      await emit(text)
    },
    end(): TabularCSVExportResult {
      return Object.freeze({ rowCount, text: sink === undefined ? parts.join('') : null })
    },
    abort(): void { parts.length = 0 },
  }
}

export type TabularCSVImportSource = string | Iterable<string> | AsyncIterable<string>

/** One CSV row: its fields by column ID, as text. */
export type TabularCSVImportRow = Readonly<Record<TabularColumnID, string>>

export interface TabularCSVImportOptions {
  /** The first record names the columns. Defaults to true; without it `columns` gives the order. */
  readonly header?: boolean
  /**
   * Maps header labels, else IDs, to column IDs, and names the columns when there is no header. A label that several
   * columns share names them in their order. A header text not found here is its own ID.
   */
  readonly columns?: readonly TabularExportColumn[]
  /** Removes the single quote an export put before formula-like text. Defaults to true. */
  readonly restore?: boolean
}

async function* chunksOf(source: TabularCSVImportSource): AsyncGenerator<string> {
  if (typeof source === 'string') { yield source; return }
  if (Symbol.asyncIterator in source) { for await (const chunk of source) yield chunk; return }
  for (const chunk of source) yield chunk
}

/** The columns that the texts of a header name, and one that several of them name, whose value would be a guess. */
function readHeader(texts: readonly string[], columns: readonly TabularExportColumn[]): { readonly names: readonly TabularColumnID[]; readonly repeated: TabularColumnID | null } {
  const byLabel = new Map<string, TabularColumnID[]>()
  const known = new Set<TabularColumnID>()
  for (const { id, label } of columns) {
    known.add(id)
    const shared = byLabel.get(label)
    if (shared === undefined) byLabel.set(label, [id])
    else shared.push(id)
  }
  const named = new Set<TabularColumnID>()
  let repeated: TabularColumnID | null = null
  const names = texts.map((text) => {
    const labelled = byLabel.get(text)
    const id = labelled?.find((candidate) => !named.has(candidate)) ?? labelled?.[0] ?? text
    // Texts that name no column of the table are left alone, such as the empty ones of a wider sheet.
    if (named.has(id) && (columns.length === 0 ? id !== '' : known.has(id))) repeated ??= id
    named.add(id)
    return id
  })
  return { names, repeated }
}

/**
 * The reference import adapter: RFC 4180 CSV from a string or from chunks, tolerant of CRLF, CR and LF, a byte
 * order mark, quoted line breaks and blank lines. A record whose field count differs from the header's is reported
 * as `column-count` and skipped, and every record as `duplicate-column` when the header names a column twice.
 * Memory is the open record, whatever the source size.
 */
export function createTabularCSVImportAdapter(options?: TabularCSVImportOptions): TabularImportAdapter<TabularCSVImportSource, TabularCSVImportRow> {
  const restore = options?.restore !== false
  const header = options?.header !== false
  const columns = options?.columns ?? []
  const read = (field: string): string => restore ? restoreTabularFormula(field) : field
  return {
    async *parse(source: TabularCSVImportSource, signal): AsyncGenerator<TabularImportRecord<TabularCSVImportRow>> {
      const parser = createTabularDelimitedParser(',')
      let names: readonly TabularColumnID[] | null = header ? null : columns.map((column) => column.id)
      let repeated: TabularColumnID | null = null
      let index = 0
      let first = true
      const records = async function* (): AsyncGenerator<readonly string[]> {
        for await (let chunk of chunksOf(source)) {
          if (signal?.aborted === true) return
          if (first) { first = false; if (chunk.charCodeAt(0) === 0xfeff) chunk = chunk.slice(1) }
          yield* parser.push(chunk)
        }
        yield* parser.end()
      }
      for await (const fields of records()) {
        // A line with nothing on it is not a record.
        if (fields === BLANK_LINE) continue
        if (names === null) { ({ names, repeated } = readHeader(fields.map(read), columns)); continue }
        if (repeated !== null) {
          yield { index, issues: [{ rowIndex: index, columnID: repeated, code: 'duplicate-column', message: `The header names the column ${repeated} more than once.` }] }
          index += 1
          continue
        }
        if (fields.length !== names.length) {
          yield { index, issues: [{ rowIndex: index, code: 'column-count', message: `Expected ${names.length} fields and found ${fields.length}.` }] }
          index += 1
          continue
        }
        const row: Record<string, string> = Object.create(null) as Record<string, string>
        for (let column = 0; column < names.length; column += 1) row[names[column]!] = read(fields[column]!)
        yield { index, value: Object.freeze(row) }
        index += 1
      }
    },
  }
}
