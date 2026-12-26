export interface TabularMessages {
  /** Sort button of a column header without its own label, named by the column. */
  readonly sort: (column: string) => string
  /**
   * Description of a column that takes part in the sort, such as "1st sort, ascending" or "2nd sort, descending",
   * the first rule included; the sort trigger names it through `aria-describedby` only while two or more columns
   * sort the rows.
   */
  readonly sortDescription: (details: { readonly position: number; readonly direction: 'ascending' | 'descending' }) => string
  /** Column menu items that sort by the column, or take its sort away. */
  readonly sortAscending: string
  readonly sortDescending: string
  readonly clearSort: string
  /** Column menu item that takes the column's filter away. */
  readonly clearFilter: string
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
  /** Name of the control that selects every row of the page, and of the control that selects one row, named by a cell of it. */
  readonly selectPage: string
  readonly selectRow: (details: { readonly name: string }) => string
  /** Name of the selection column's header while it holds no bulk control. */
  readonly selectionColumn: string
  /** Name of the region that scrolls a table wider than its frame, from the table's own label. */
  readonly scrollRegion: (label: string) => string
  /** Button and group name of the control that shows and hides columns. */
  readonly columnVisibility: string
  /** The button that opens every loaded group or detail row, and the one that closes them. */
  readonly expandAll: string
  readonly collapseAll: string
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
  /** Name of the button that opens a column's filter, named by the column. */
  readonly filterColumn: (column: string) => string
  /** Placeholder of the text filter. */
  readonly filterText: string
  /** Names of the two bounds of a date or number range filter, each named by the column it filters. */
  readonly filterStartDate: (column: string) => string
  readonly filterEndDate: (column: string) => string
  readonly filterMinimum: (column: string) => string
  readonly filterMaximum: (column: string) => string
  /** Names of the two values of a toggle filter, and of the choice that removes a single-choice filter. */
  readonly filterYes: string
  readonly filterNo: string
  readonly filterAny: string
  /** Name of the list of active filters, and its buttons. */
  readonly activeFilters: string
  readonly removeFilter: (details: { readonly label: string; readonly value: string }) => string
  readonly clearFilters: string
  /** The button that lists the filters that do not fit the summary's row, with how many they are. */
  readonly moreFilters: (count: number) => string
  /** One active filter as its chip reads: the column and what it keeps, for example "Status: Open". */
  readonly filterSummary: (details: { readonly label: string; readonly value: string }) => string
  /** What a range filter keeps; either end can be missing. */
  readonly filterRange: (details: { readonly minimum: string | null; readonly maximum: string | null }) => string
  /** Button that copies the cell range or the current cell, and its outcome. */
  readonly copyRange: string
  readonly copied: string
  readonly copyFailed: string
  /** Outcome of a copy pressed while no cell is chosen. */
  readonly copyNoCell: string
  /** Menu button that exports rows, its items by scope and the outcome of a failed export. */
  readonly exportRows: string
  readonly exportView: string
  readonly exportSelection: string
  readonly exportAllMatching: string
  readonly exportFailed: string
  /** The outcome of a finished export: how many rows went into which file. */
  readonly exported: (details: { readonly rowCount: number; readonly fileName: string }) => string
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
  /** Editor errors of a date outside the allowed range; the argument is the bound as `YYYY-MM-DD`. */
  readonly onOrAfter: (date: string) => string
  readonly onOrBefore: (date: string) => string
  /** Name of the button that opens the calendar of a date editor. */
  readonly openCalendar: string
}

const rowCount = (count: number) => `${count} ${count === 1 ? 'row' : 'rows'}`

/** What one selection gesture did; the count is unknown while the source has not told how many rows match. */
export interface TabularSelectionAnnouncement {
  readonly change: 'select' | 'deselect' | 'all-matching' | 'clear'
  readonly count: { readonly kind: string; readonly value?: number }
}

export function announceSelection(messages: TabularMessages, { change, count }: TabularSelectionAnnouncement): string {
  const known = count.kind === 'known' ? count.value ?? 0 : null
  switch (change) {
    case 'select': return messages.rowsSelected({ count: known ?? 0 })
    case 'deselect': return messages.rowsDeselected({ count: known ?? 0 })
    case 'all-matching': return messages.allMatchingSelected({ count: known })
    default: return messages.selectionCleared
  }
}

function ordinal(position: number) {
  const tens = position % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][position % 10] ?? 'th'
  return `${position}${suffix}`
}

export const tabularMessages: TabularMessages = {
  sort: column => `Sort by ${column}`,
  sortDescription: ({ position, direction }) => `${ordinal(position)} sort, ${direction}`,
  sortAscending: 'Sort ascending',
  sortDescending: 'Sort descending',
  clearSort: 'Clear sort',
  clearFilter: 'Clear filter',
  loading: 'Loading…',
  notLoaded: 'Nothing loaded yet.',
  noData: 'No data.',
  noMatches: 'No rows match.',
  loadFailed: 'Could not load the rows.',
  retry: 'Try again',
  selectPage: 'Select all rows on this page',
  selectRow: ({ name }) => `Select ${name}`,
  selectionColumn: 'Selection',
  scrollRegion: label => `${label}, scrollable`,
  columnVisibility: 'Columns',
  expandAll: 'Expand all',
  collapseAll: 'Collapse all',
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
  filterColumn: column => `Filter ${column}`,
  filterText: 'Contains',
  filterStartDate: column => `${column} start date`,
  filterEndDate: column => `${column} end date`,
  filterMinimum: column => `${column} minimum`,
  filterMaximum: column => `${column} maximum`,
  filterYes: 'Yes',
  filterNo: 'No',
  filterAny: 'Any',
  activeFilters: 'Active filters',
  removeFilter: ({ label, value }) => `${label}: ${value}, remove filter`,
  clearFilters: 'Clear all filters',
  moreFilters: count => `${count} more filters`,
  filterSummary: ({ label, value }) => `${label}: ${value}`,
  filterRange: ({ minimum, maximum }) => minimum !== null && maximum !== null ? `${minimum} to ${maximum}`
    : minimum !== null ? `${minimum} or more` : `${maximum ?? ''} or less`,
  copyRange: 'Copy',
  copied: 'Copied.',
  copyFailed: 'Could not copy.',
  copyNoCell: 'Choose a cell to copy first.',
  exportRows: 'Export',
  exportView: 'Export this view as CSV',
  exportSelection: 'Export the selection as CSV',
  exportAllMatching: 'Export all matching rows as CSV',
  exportFailed: 'Could not export the rows.',
  exported: ({ rowCount, fileName }) => `Exported ${rowCount} ${rowCount === 1 ? 'row' : 'rows'} to ${fileName}.`,
  commitFailed: ({ count }) => count === 1 ? 'A change could not be saved.' : `${count} changes could not be saved.`,
  editReverted: 'The edit was discarded because the value was not valid.',
  valueRequired: 'Enter a value.',
  notANumber: 'Enter a number.',
  notAnInteger: 'Enter a whole number.',
  notADate: 'Enter a complete date.',
  atLeast: minimum => `Enter ${minimum} or more.`,
  atMost: maximum => `Enter ${maximum} or less.`,
  onOrAfter: date => `Enter ${date} or later.`,
  onOrBefore: date => `Enter ${date} or earlier.`,
  openCalendar: 'Open calendar',
}

export const tabularMessagesKo: TabularMessages = {
  sort: column => `${column} 정렬`,
  sortDescription: ({ position, direction }) => `${position}번째 정렬 기준, ${direction === 'ascending' ? '오름차순' : '내림차순'}`,
  sortAscending: '오름차순 정렬',
  sortDescending: '내림차순 정렬',
  clearSort: '정렬 해제',
  clearFilter: '필터 해제',
  loading: '불러오는 중…',
  notLoaded: '아직 불러오지 않았습니다.',
  noData: '데이터가 없습니다.',
  noMatches: '일치하는 행이 없습니다.',
  loadFailed: '행을 불러오지 못했습니다.',
  retry: '다시 시도',
  selectPage: '이 페이지의 행 모두 선택',
  selectRow: ({ name }) => `${name} 선택`,
  selectionColumn: '선택',
  scrollRegion: label => `${label} 스크롤 영역`,
  columnVisibility: '열 표시',
  expandAll: '모두 펼치기',
  collapseAll: '모두 접기',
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
  filterColumn: column => `${column} 필터`,
  filterText: '포함하는 값',
  filterStartDate: column => `${column} 시작일`,
  filterEndDate: column => `${column} 종료일`,
  filterMinimum: column => `${column} 최솟값`,
  filterMaximum: column => `${column} 최댓값`,
  filterYes: '예',
  filterNo: '아니요',
  filterAny: '전체',
  activeFilters: '적용 중인 필터',
  removeFilter: ({ label, value }) => `${label}: ${value}, 필터 해제`,
  clearFilters: '필터 모두 해제',
  moreFilters: count => `필터 ${count}개 더 보기`,
  filterSummary: ({ label, value }) => `${label}: ${value}`,
  filterRange: ({ minimum, maximum }) => minimum !== null && maximum !== null ? `${minimum}부터 ${maximum}까지`
    : minimum !== null ? `${minimum} 이상` : `${maximum ?? ''} 이하`,
  copyRange: '복사',
  copied: '복사했습니다.',
  copyFailed: '복사하지 못했습니다.',
  copyNoCell: '복사할 칸을 먼저 고르세요.',
  exportRows: '내보내기',
  exportView: '현재 보기를 CSV로 내보내기',
  exportSelection: '선택한 행을 CSV로 내보내기',
  exportAllMatching: '일치하는 모든 행을 CSV로 내보내기',
  exportFailed: '행을 내보내지 못했습니다.',
  exported: ({ rowCount, fileName }) => `행 ${rowCount}개를 ${fileName} 파일로 내보냈습니다.`,
  commitFailed: ({ count }) => `${count}개 변경을 저장하지 못했습니다.`,
  editReverted: '값이 올바르지 않아 편집을 취소했습니다.',
  valueRequired: '값을 입력하세요.',
  notANumber: '숫자를 입력하세요.',
  notAnInteger: '정수를 입력하세요.',
  notADate: '날짜를 끝까지 입력하세요.',
  atLeast: minimum => `${minimum} 이상을 입력하세요.`,
  atMost: maximum => `${maximum} 이하를 입력하세요.`,
  onOrAfter: date => `${date} 이후 날짜를 입력하세요.`,
  onOrBefore: date => `${date} 이전 날짜를 입력하세요.`,
  openCalendar: '달력 열기',
}
