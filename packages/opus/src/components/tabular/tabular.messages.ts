export interface TabularMessages {
  /** Sort button of a column header without its own label, named by the column. */
  readonly sort: (column: string) => string
}

export const tabularMessages: TabularMessages = {
  sort: column => `Sort by ${column}`,
}

export const tabularMessagesKo: TabularMessages = {
  sort: column => `${column} 정렬`,
}
