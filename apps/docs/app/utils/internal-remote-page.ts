import type { RemoteTableRequest } from '@sectile/opus'
import type { InternalSubjectColumn } from '~/data/internal-subject-column'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'

/**
 * One page of a subject's records, filtered and sorted as a service would answer it, with the count of every match.
 * Documentation-only; the preview turns it into the answer of the API its example calls.
 */
export function internalRemotePage<Item extends { readonly id: string }>(
  records: readonly Item[],
  columns: readonly InternalSubjectColumn[],
  { query, access }: Pick<RemoteTableRequest, 'query'> & { readonly access: { readonly page: number, readonly itemsPerPage: number } },
): { readonly items: readonly Item[], readonly total: number } {
  const { initialView } = createInternalFlatView(records, columns, {
    query, access: { kind: 'page', page: access.page, itemsPerPage: access.itemsPerPage, cursor: null },
  })
  const byID = new Map(records.map(record => [record.id, record]))
  const { visibleRowCount } = initialView
  return { items: initialView.rows.map(row => byID.get(row.id)!), total: visibleRowCount.kind === 'known' ? visibleRowCount.value : 0 }
}
