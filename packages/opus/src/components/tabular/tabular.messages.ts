export interface TabularMessages {
  /** Sort button of a column header without its own label, named by the column. */
  readonly sort: (column: string) => string
  /** Body text while nothing is loaded and a request is pending; loading itself is conveyed by aria-busy, not announced. */
  readonly loading: string
  /** Body text before any request has been issued. */
  readonly notLoaded: string
  /** Body text and announcement of a source that answered with no rows and no filter applied. */
  readonly noData: string
  /** Body text and announcement of a filter that matched no rows. */
  readonly noMatches: string
  /** Body text of a failed request, shown with the retry button when asking again can help. */
  readonly loadFailed: string
  /** Retry button after a failed request. */
  readonly retry: string
  /** Announcement of a settled view whose total matching count is known. */
  readonly results: (details: { readonly count: number }) => string
  /** Announcement of a settled view whose total is unknown, such as an infinite list. */
  readonly loadedRows: (details: { readonly count: number }) => string
}

const rowCount = (count: number) => `${count} ${count === 1 ? 'row' : 'rows'}`

export const tabularMessages: TabularMessages = {
  sort: column => `Sort by ${column}`,
  loading: 'Loading…',
  notLoaded: 'Nothing loaded yet.',
  noData: 'No data.',
  noMatches: 'No rows match.',
  loadFailed: 'Could not load the rows.',
  retry: 'Try again',
  results: ({ count }) => `${rowCount(count)} found.`,
  loadedRows: ({ count }) => `${rowCount(count)} loaded.`,
}

export const tabularMessagesKo: TabularMessages = {
  sort: column => `${column} 정렬`,
  loading: '불러오는 중…',
  notLoaded: '아직 불러오지 않았습니다.',
  noData: '데이터가 없습니다.',
  noMatches: '일치하는 행이 없습니다.',
  loadFailed: '행을 불러오지 못했습니다.',
  retry: '다시 시도',
  results: ({ count }) => `${count}개 행을 찾았습니다.`,
  loadedRows: ({ count }) => `${count}개 행을 불러왔습니다.`,
}
