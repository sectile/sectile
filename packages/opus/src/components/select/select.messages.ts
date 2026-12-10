export interface SelectMessages {
  /** Select trigger without a value or placeholder. */
  readonly placeholder: string
  /** Description of a read-only select trigger. */
  readonly readonly: string
  /** Combobox input without a placeholder. */
  readonly searchPlaceholder: string
  /** Combobox suggestions without a match. */
  readonly empty: string
}

export const selectMessages: SelectMessages = {
  placeholder: 'Select', readonly: 'Read-only', searchPlaceholder: 'Search or select', empty: 'No results found.',
}

export const selectMessagesKo: SelectMessages = {
  placeholder: '선택', readonly: '읽기 전용', searchPlaceholder: '검색 또는 선택', empty: '검색 결과가 없습니다.',
}
