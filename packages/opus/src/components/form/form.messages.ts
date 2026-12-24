export interface FormMessages {
  /** Marker after the label of a required field. */
  readonly requiredMarker: string
  /** Shown when a required native input of the application has no value. */
  readonly required: string
  /** Shown when a required control without a selection takes one choice. */
  readonly requiredChoice: string
  /** Shown when a required checkbox or switch is off. */
  readonly requiredCheck: string
  /** Shown when a required control without a selection takes several choices. */
  readonly requiredSelection: string
}

export const formMessages: FormMessages = {
  requiredMarker: '(required)',
  required: 'This field is required.',
  requiredChoice: 'Select an item.',
  requiredCheck: 'This option is required.',
  requiredSelection: 'Select at least one item.',
}

export const formMessagesKo: FormMessages = {
  requiredMarker: '(필수)',
  required: '필수 항목입니다.',
  requiredChoice: '항목을 선택하세요.',
  requiredCheck: '반드시 선택해야 하는 항목입니다.',
  requiredSelection: '항목을 하나 이상 선택하세요.',
}
