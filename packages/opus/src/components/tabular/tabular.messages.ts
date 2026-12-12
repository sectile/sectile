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
  /** Announcement of a column move: the column's name and its new place among the visible columns. */
  readonly columnMoved: (details: { readonly label: string; readonly position: number; readonly count: number }) => string
  /** Announcement of a range or page selected, or deselected, by one gesture. */
  readonly rowsSelected: (details: { readonly count: number }) => string
  readonly rowsDeselected: (details: { readonly count: number }) => string
  /** Announcement of a select-all over every matching row; the count is absent while the total is unknown. */
  readonly allMatchingSelected: (details: { readonly count: number | null }) => string
  readonly selectionCleared: string
  /** Label of the button that opens a column's menu, named by the column. */
  readonly columnMenu: (column: string) => string
  readonly moveToStart: string
  readonly moveEarlier: string
  readonly moveLater: string
  readonly moveToEnd: string
  readonly pinToStart: string
  readonly pinToEnd: string
  readonly unpin: string
  readonly hideColumn: string
  /** Column menu item that groups the rows by the column. */
  readonly groupByColumn: string
  /** Column menu item of a column that already groups the rows. */
  readonly ungroupColumn: string
  /** Name of the group path summary, which lists the columns that group the rows. */
  readonly groupedBy: string
  /** Button of the group path that stops grouping by one column, named by the column. */
  readonly removeGroup: (column: string) => string
  /** Button of the group path that stops grouping altogether. */
  readonly clearGroups: string
  /** Announcement of edits the source refused while the person was elsewhere. */
  readonly commitFailed: (details: { readonly count: number }) => string
  /** Announcement of an edit given up because leaving the editor could not commit its invalid value. */
  readonly editReverted: string
  /** Editor error of an empty value in a column that needs one. */
  readonly valueRequired: string
  /** Editor error of text that is not a number. */
  readonly notANumber: string
  /** Editor error of a fractional number where a whole number is needed. */
  readonly notAnInteger: string
  /** Editor error of a date field that holds no complete date. */
  readonly notADate: string
  /** Editor errors of a number outside the allowed range. */
  readonly atLeast: (minimum: number) => string
  readonly atMost: (maximum: number) => string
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
  columnMoved: ({ label, position, count }) => `${label}, column ${position} of ${count}.`,
  rowsSelected: ({ count }) => `${rowCount(count)} selected.`,
  rowsDeselected: ({ count }) => `${rowCount(count)} deselected.`,
  allMatchingSelected: ({ count }) => count === null ? 'All matching rows selected.' : `All ${rowCount(count)} selected.`,
  selectionCleared: 'Selection cleared.',
  columnMenu: column => `${column} column options`,
  moveToStart: 'Move to start',
  moveEarlier: 'Move earlier',
  moveLater: 'Move later',
  moveToEnd: 'Move to end',
  pinToStart: 'Pin to start',
  pinToEnd: 'Pin to end',
  unpin: 'Unpin',
  hideColumn: 'Hide column',
  groupByColumn: 'Group by this column',
  ungroupColumn: 'Stop grouping by this column',
  groupedBy: 'Grouped by',
  removeGroup: column => `Stop grouping by ${column}`,
  clearGroups: 'Clear grouping',
  commitFailed: ({ count }) => count === 1 ? 'A change could not be saved.' : `${count} changes could not be saved.`,
  editReverted: 'The edit was discarded because the value was not valid.',
  valueRequired: 'Enter a value.',
  notANumber: 'Enter a number.',
  notAnInteger: 'Enter a whole number.',
  notADate: 'Enter a complete date.',
  atLeast: minimum => `Enter ${minimum} or more.`,
  atMost: maximum => `Enter ${maximum} or less.`,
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
  columnMoved: ({ label, position, count }) => `${label}, ${count}개 열 중 ${position}번째입니다.`,
  rowsSelected: ({ count }) => `${count}개 행을 선택했습니다.`,
  rowsDeselected: ({ count }) => `${count}개 행의 선택을 해제했습니다.`,
  allMatchingSelected: ({ count }) => count === null ? '일치하는 모든 행을 선택했습니다.' : `일치하는 ${count}개 행을 모두 선택했습니다.`,
  selectionCleared: '선택을 모두 해제했습니다.',
  columnMenu: column => `${column} 열 옵션`,
  moveToStart: '맨 앞으로 이동',
  moveEarlier: '앞으로 이동',
  moveLater: '뒤로 이동',
  moveToEnd: '맨 뒤로 이동',
  pinToStart: '앞에 고정',
  pinToEnd: '뒤에 고정',
  unpin: '고정 해제',
  hideColumn: '열 숨기기',
  groupByColumn: '이 열로 묶기',
  ungroupColumn: '이 열로 묶지 않기',
  groupedBy: '묶음 기준',
  removeGroup: column => `${column}(으)로 묶지 않기`,
  clearGroups: '묶기 모두 해제',
  commitFailed: ({ count }) => `${count}개 변경을 저장하지 못했습니다.`,
  editReverted: '값이 올바르지 않아 편집을 취소했습니다.',
  valueRequired: '값을 입력하세요.',
  notANumber: '숫자를 입력하세요.',
  notAnInteger: '정수를 입력하세요.',
  notADate: '날짜를 끝까지 입력하세요.',
  atLeast: minimum => `${minimum} 이상을 입력하세요.`,
  atMost: maximum => `${maximum} 이하를 입력하세요.`,
}
