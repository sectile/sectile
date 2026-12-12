import { fail, ok } from '../foundation.js'
import type { TabularAbortSignal, TabularColumnID, TabularResult } from '../tabular.contracts.js'

/** Why a row cannot be imported. `columnID` names the field at fault when there is one. */
export interface TabularImportIssue {
  readonly rowIndex: number
  readonly columnID?: TabularColumnID
  readonly code: string
  readonly message?: string
}

/** One record of the source: a row that parsed, or the issues that kept it from parsing. `index` counts data records from 0. */
export type TabularImportRecord<Row> =
  | { readonly index: number; readonly value: Row; readonly issues?: undefined }
  | { readonly index: number; readonly issues: readonly TabularImportIssue[]; readonly value?: undefined }

/**
 * Reads a source into records. `parse` is a (possibly async) iterable so a source that arrives in pieces is
 * read as it comes and never held whole. `validate` checks one parsed row and returns its issues, none for a
 * valid row.
 */
export interface TabularImportAdapter<Source, Row> {
  parse(source: Source, signal: TabularAbortSignal | undefined): AsyncIterable<TabularImportRecord<Row>> | Iterable<TabularImportRecord<Row>>
  validate?(row: Row, index: number): readonly TabularImportIssue[] | undefined | Promise<readonly TabularImportIssue[] | undefined>
}

/** How many rows the host took and refused of the batch it was given. */
export interface TabularImportCommitResult {
  readonly accepted: number
  readonly rejected: number
}

export interface TabularImportOptions<Row> {
  /** Takes a batch of valid rows. Called once per `chunkSize` valid rows and once for the rest. */
  readonly commit: (rows: readonly Row[], batch: number) => TabularImportCommitResult | Promise<TabularImportCommitResult>
  /** Valid rows per commit. Defaults to 500. */
  readonly chunkSize?: number
  /** Issues kept in the result; later ones are counted, not kept. Defaults to 1,000. */
  readonly maxErrors?: number
  readonly signal?: TabularAbortSignal
}

export interface TabularImportSummary {
  /** Records read, valid or not. */
  readonly read: number
  /** Records that failed to parse or validate; they are not committed. */
  readonly invalid: number
  /** Rows the commit callback took, in all batches. */
  readonly accepted: number
  /** Rows the commit callback refused, in all batches. */
  readonly rejected: number
  /** The first `maxErrors` issues, in source order. */
  readonly issues: readonly TabularImportIssue[]
  /** Every issue found, including those past `maxErrors`. */
  readonly issueCount: number
}

export const TABULAR_IMPORT_DEFAULT_CHUNK_SIZE = 500
export const TABULAR_IMPORT_DEFAULT_MAX_ERRORS = 1_000

function aborted(signal: TabularAbortSignal | undefined): TabularResult<never> {
  return fail('transition-rejection', 'interchange-aborted', 'The import was aborted.', { reason: signal?.reason })
}

/**
 * Reads a source through an adapter, checks each row, and hands the valid rows to `commit` in batches. A row that
 * fails is skipped and reported, and the import goes on: one bad row does not cost the others. Only `maxErrors`
 * issues are kept, so a source that is wrong everywhere costs a counter, not memory. Each commit is awaited before
 * the next batch is read. Memory is one batch plus the kept issues. Cost: O(records) plus the adapter's own.
 *
 * It fails with `invalid-interchange-options` for bad options, `interchange-aborted` when the signal aborts, and
 * `interchange-failed` when the adapter, the validator or the commit callback throws, or the commit callback
 * reports counts that do not fit its batch. Batches already committed stay committed.
 */
export async function importTabular<Source, Row>(
  source: Source,
  adapter: TabularImportAdapter<Source, Row>,
  options: TabularImportOptions<Row>,
): Promise<TabularResult<TabularImportSummary>> {
  const chunkSize = options.chunkSize ?? TABULAR_IMPORT_DEFAULT_CHUNK_SIZE
  const maxErrors = options.maxErrors ?? TABULAR_IMPORT_DEFAULT_MAX_ERRORS
  if (!Number.isSafeInteger(chunkSize) || chunkSize < 1) return fail('transition-rejection', 'invalid-interchange-options', 'chunkSize must be a positive integer.', { chunkSize })
  if (!Number.isSafeInteger(maxErrors) || maxErrors < 0) return fail('transition-rejection', 'invalid-interchange-options', 'maxErrors must be a non-negative integer.', { maxErrors })
  if (typeof options.commit !== 'function') return fail('transition-rejection', 'invalid-interchange-options', 'An import needs a commit callback.')
  const signal = options.signal
  const stopped = (): boolean => signal?.aborted === true
  if (stopped()) return aborted(signal)

  const issues: TabularImportIssue[] = []
  let issueCount = 0
  let read = 0
  let invalid = 0
  let accepted = 0
  let rejected = 0
  let batch: Row[] = []
  let batches = 0

  const note = (found: readonly TabularImportIssue[]): void => {
    for (const issue of found) {
      issueCount += 1
      if (issues.length < maxErrors) issues.push(issue)
    }
  }
  const flush = async (): Promise<TabularResult<null>> => {
    if (batch.length === 0) return ok(null)
    const rows = batch
    batch = []
    batches += 1
    const outcome = await options.commit(rows, batches)
    if (
      outcome === null || typeof outcome !== 'object'
      || !Number.isSafeInteger(outcome.accepted) || !Number.isSafeInteger(outcome.rejected)
      || outcome.accepted < 0 || outcome.rejected < 0 || outcome.accepted + outcome.rejected > rows.length
    ) {
      return fail('transition-rejection', 'interchange-failed', 'The commit callback must report accepted and rejected counts that fit its batch.', { batch: batches, size: rows.length })
    }
    accepted += outcome.accepted
    rejected += outcome.rejected
    return ok(null)
  }

  try {
    for await (const record of adapter.parse(source, signal)) {
      if (stopped()) return aborted(signal)
      read += 1
      // A record that carries issues did not parse; one that carries a value is checked by the adapter.
      const found: readonly TabularImportIssue[] | undefined = record.issues
        ?? (adapter.validate === undefined ? undefined : await adapter.validate(record.value as Row, record.index))
      if (record.issues !== undefined || (found !== undefined && found.length > 0)) {
        invalid += 1
        if (found !== undefined) note(found)
        continue
      }
      batch.push(record.value as Row)
      if (batch.length >= chunkSize) {
        const flushed = await flush()
        if (!flushed.ok) return flushed
      }
    }
    if (stopped()) return aborted(signal)
    const flushed = await flush()
    if (!flushed.ok) return flushed
  } catch (error) {
    return stopped() ? aborted(signal) : fail('transition-rejection', 'interchange-failed', 'The import adapter or the commit callback failed.', { cause: error })
  }
  return ok(Object.freeze({ read, invalid, accepted, rejected, issues: Object.freeze(issues), issueCount }))
}
