export interface HierarchicalMessages {
  /** Disclosure button that shows or hides the children of one tree item. */
  readonly subitems: (label: string) => string
  /** Name of the tree select search input outside a form field. */
  readonly search: string
  /** Placeholder of the tree select input without a `placeholder`. */
  readonly searchOrSelect: string
  /** Tree select search without matches. */
  readonly noResults: string
  /** Placeholder of the cascade select without a `placeholder`. */
  readonly selectItem: string
  /** Description of a read-only cascade select trigger. */
  readonly readOnly: string
}

export const hierarchicalMessages: HierarchicalMessages = {
  subitems: label => `Subitems of ${label}`,
  search: 'Search items',
  searchOrSelect: 'Search or select',
  noResults: 'No results found.',
  selectItem: 'Select an item',
  readOnly: 'Read-only',
}

export const hierarchicalMessagesKo: HierarchicalMessages = {
  subitems: label => `${label} 하위 항목`,
  search: '항목 검색',
  searchOrSelect: '검색 또는 선택',
  noResults: '검색 결과가 없습니다.',
  selectItem: '항목 선택',
  readOnly: '읽기 전용',
}
