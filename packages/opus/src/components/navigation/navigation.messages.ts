export interface NavigationMessages {
  /** Scrolls an overflowing tab strip back toward its start. */
  readonly previousTab: string
  /** Scrolls an overflowing tab strip forward toward its end. */
  readonly nextTab: string
  /** Name of the pagination landmark. */
  readonly pagination: string
  /** Name of one page button. */
  readonly page: (page: number) => string
  readonly firstPage: string
  readonly previousPage: string
  readonly nextPage: string
  readonly lastPage: string
  /** Name of the breadcrumb landmark. */
  readonly breadcrumb: string
  /** Name of a navigation menu shown as a popover without a label. */
  readonly menu: string
  /** Stepper action that returns to the previous step. */
  readonly previousStep: string
  /** Stepper action that moves to the next step. */
  readonly nextStep: string
}

export const navigationMessages: NavigationMessages = {
  previousTab: 'Show previous tab',
  nextTab: 'Show next tab',
  pagination: 'Pagination',
  page: page => `Page ${page}`,
  firstPage: 'First page',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  lastPage: 'Last page',
  breadcrumb: 'Breadcrumb',
  menu: 'Navigation menu',
  previousStep: 'Previous',
  nextStep: 'Next',
}

export const navigationMessagesKo: NavigationMessages = {
  previousTab: '이전 탭 보기',
  nextTab: '다음 탭 보기',
  pagination: '페이지 탐색',
  page: page => `${page} 페이지`,
  firstPage: '첫 페이지',
  previousPage: '이전 페이지',
  nextPage: '다음 페이지',
  lastPage: '마지막 페이지',
  breadcrumb: '현재 위치',
  menu: '탐색 메뉴',
  previousStep: '이전',
  nextStep: '다음',
}
