export interface MenuMessages {
  /** Trigger text of a menu button without a trigger label. */
  readonly menu: string
  /** Name of the command palette search field and results. */
  readonly search: string
  readonly searching: string
  readonly noResults: string
  /** A command palette group whose search failed. */
  readonly searchFailed: (group: string) => string
  readonly retry: string
  /** Footer hint next to the arrow keys of the command palette dialog. */
  readonly navigate: string
  /** Footer action that opens the highlighted command. */
  readonly open: string
  /** Footer action that closes the command palette dialog. */
  readonly close: string
}

export const menuMessages: MenuMessages = {
  menu: 'Menu',
  search: 'Search commands',
  searching: 'Searching…',
  noResults: 'No results found.',
  searchFailed: group => `Couldn’t search ${group}.`,
  retry: 'Try again',
  navigate: 'Navigate',
  open: 'Open',
  close: 'Close',
}

export const menuMessagesKo: MenuMessages = {
  menu: '메뉴',
  search: '명령 검색',
  searching: '검색 중…',
  noResults: '검색 결과가 없습니다.',
  searchFailed: group => `${group} 검색에 실패했습니다.`,
  retry: '다시 시도',
  navigate: '이동',
  open: '열기',
  close: '닫기',
}
