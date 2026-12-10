/** Built-in text of the transfer lists. */
export interface SelectionMessages {
  /** Title of the source list without a `sourceLabel`. */
  readonly availableItems: string
  /** Title of the target list without a `targetLabel`. */
  readonly selectedItems: string
  /** Name of the move buttons between the two lists. */
  readonly moveBetweenLists: string
  readonly moveSelectedRight: string
  readonly moveSelectedLeft: string
  readonly moveAllRight: string
  readonly moveAllLeft: string
  /** An empty list. */
  readonly noItems: string
}

export const selectionMessages: SelectionMessages = {
  availableItems: 'Available items',
  selectedItems: 'Selected items',
  moveBetweenLists: 'Move between lists',
  moveSelectedRight: 'Move selected items right',
  moveSelectedLeft: 'Move selected items left',
  moveAllRight: 'Move all items right',
  moveAllLeft: 'Move all items left',
  noItems: 'No items',
}

export const selectionMessagesKo: SelectionMessages = {
  availableItems: '사용 가능한 항목',
  selectedItems: '선택한 항목',
  moveBetweenLists: '목록 간 이동',
  moveSelectedRight: '선택 항목을 오른쪽으로 이동',
  moveSelectedLeft: '선택 항목을 왼쪽으로 이동',
  moveAllRight: '전체 항목을 오른쪽으로 이동',
  moveAllLeft: '전체 항목을 왼쪽으로 이동',
  noItems: '항목 없음',
}
