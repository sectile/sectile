export interface ClearMessages {
  /** Clear button without a label. */
  readonly button: string
  /** Clear control of a field that clears its selection. */
  readonly selection: string
  /** Clear control of a range field. */
  readonly range: string
  /** Clear control of a number or quantity field. */
  readonly quantity: string
}

export const clearMessages: ClearMessages = {
  button: 'Clear value', selection: 'Clear selection', range: 'Clear range', quantity: 'Clear quantity',
}

export const clearMessagesKo: ClearMessages = {
  button: '값 지우기', selection: '선택 지우기', range: '범위 지우기', quantity: '수량 지우기',
}
