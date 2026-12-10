export interface FormMessages {
  /** Marker after the label of a required field. */
  readonly requiredMarker: string
  /** Validation message of a required choice control without a selection. */
  readonly requiredSelection: string
}

export const formMessages: FormMessages = {
  requiredMarker: '(required)', requiredSelection: 'Select at least one item.',
}

export const formMessagesKo: FormMessages = {
  requiredMarker: '(필수)', requiredSelection: '항목을 하나 이상 선택하세요.',
}
