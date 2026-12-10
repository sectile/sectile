export interface TextInputMessages {
  /** Save button of an editable with actions. */
  readonly saveEdit: string
  /** Cancel button of an editable with actions. */
  readonly cancelEdit: string
  /** Preview text of an empty editable without a placeholder. */
  readonly edit: string
  /** Description of a read-only editable preview. */
  readonly readonly: string
  /** Increment button of a spin button; `label` is the spin button's label, if any. */
  readonly increase: (label?: string) => string
  /** Decrement button of a spin button; `label` is the spin button's label, if any. */
  readonly decrease: (label?: string) => string
  /** Name of the pin input cells when the pin input has no `label`. */
  readonly pinCode: string
  /** A pin input cell; `index` counts from 1. */
  readonly pinCell: (name: string, index: number, count: number) => string
  /** Shown when a required pin input is incomplete. */
  readonly pinRequired: string
  /** Placeholder of a quantity field without one. */
  readonly quantityPlaceholder: string
  /** Display unit select of a quantity field; `label` is the field's label, if any. */
  readonly displayUnit: (label?: string) => string
}

export const textInputMessages: TextInputMessages = {
  saveEdit: 'Save changes',
  cancelEdit: 'Cancel editing',
  edit: 'Edit',
  readonly: 'Read only',
  increase: label => label ? `Increase ${label}` : 'Increase',
  decrease: label => label ? `Decrease ${label}` : 'Decrease',
  pinCode: 'Verification code',
  pinCell: (name, index, count) => `${name} ${index} of ${count}`,
  pinRequired: 'Enter the full verification code.',
  quantityPlaceholder: 'Enter quantity',
  displayUnit: label => label ? `${label} display unit` : 'Display unit',
}

export const textInputMessagesKo: TextInputMessages = {
  saveEdit: '편집 저장',
  cancelEdit: '편집 취소',
  edit: '편집',
  readonly: '읽기 전용',
  increase: label => label ? `${label} 늘리기` : '늘리기',
  decrease: label => label ? `${label} 줄이기` : '줄이기',
  pinCode: '인증 코드',
  pinCell: (name, index, count) => `${name} ${count}자리 중 ${index}번째`,
  pinRequired: '확인 코드의 모든 자리를 입력하세요.',
  quantityPlaceholder: '수량 입력',
  displayUnit: label => label ? `${label} 표시 단위` : '표시 단위',
}
