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
  /** Shown when a control still holds an entry that is not finished, such as text in composition. */
  readonly incomplete: string
  /** Shown when the application did not take the value that was entered. */
  readonly unavailable: string
}

export const formMessages: FormMessages = {
  requiredMarker: '(required)',
  required: 'This field is required.',
  requiredChoice: 'Select an item.',
  requiredCheck: 'This option is required.',
  requiredSelection: 'Select at least one item.',
  incomplete: 'Finish this entry before submitting.',
  unavailable: 'This value is not available.',
}

export const formMessagesKo: FormMessages = {
  requiredMarker: '(필수)',
  required: '필수 항목입니다.',
  requiredChoice: '항목을 선택하세요.',
  requiredCheck: '반드시 선택해야 하는 항목입니다.',
  requiredSelection: '항목을 하나 이상 선택하세요.',
  incomplete: '입력을 마친 뒤 다시 제출하세요.',
  unavailable: '선택할 수 없는 값입니다.',
}
