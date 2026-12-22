/** Schemes whose address carries a host after `//`, so `scheme://example.com` is an address a person can type. */
const authoritySchemes: ReadonlySet<string> = new Set(['http', 'https', 'ftp', 'ftps', 'sftp', 'ws', 'wss', 'ssh'])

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
  /** Fixed name of the toggle that shows a password; `label` is the password field's label, if any. */
  readonly showPassword: (label?: string) => string
  /** Name of the status shown while a search field is loading. */
  readonly searching: string
  /** Shown when a required field has no value. */
  readonly issueMissing: string
  /** Shown when an email field holds text that is not an email address. */
  readonly issueEmail: string
  /**
   * Shown when a URL field holds text that is not an absolute address; `scheme` is the example scheme. A scheme
   * with an authority (a host after `//`) gets an example address; any other, such as `mailto`, is named only.
   */
  readonly issueURL: (scheme: string) => string
  /** Shown when a URL field holds an address with a scheme it does not accept. */
  readonly issueScheme: (schemes: readonly string[]) => string
  /** Shown when a tel field holds text that is not a telephone number. */
  readonly issueTel: string
  /** Shown when a text is shorter than the minimum length. */
  readonly issueTooShort: (min: number) => string
  /** Shown when a text is longer than the maximum length. */
  readonly issueTooLong: (max: number) => string
  /** Shown when a text does not match the requested pattern. */
  readonly issuePattern: string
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
  showPassword: label => label ? `Show ${label}` : 'Show password',
  searching: 'Searching',
  issueMissing: 'Enter a value.',
  issueEmail: 'Enter an email address, for example name@example.com.',
  issueURL: scheme => authoritySchemes.has(scheme) ? `Enter a full web address, for example ${scheme}://example.com.` : `Enter a full address that starts with ${scheme}:.`,
  issueScheme: schemes => `Only ${schemes.join(', ')} addresses are accepted.`,
  issueTel: 'Enter a valid phone number.',
  issueTooShort: min => `Enter at least ${min} characters.`,
  issueTooLong: max => `Enter at most ${max} characters.`,
  issuePattern: 'Match the requested format.',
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
  showPassword: label => label ? `${label} 표시` : '비밀번호 표시',
  searching: '검색하는 중',
  issueMissing: '값을 입력하세요.',
  issueEmail: '이메일 주소 형식으로 입력하세요. 예: name@example.com',
  issueURL: scheme => authoritySchemes.has(scheme) ? `${scheme}://로 시작하는 전체 주소를 입력하세요. 예: ${scheme}://example.com` : `${scheme}:로 시작하는 전체 주소를 입력하세요.`,
  issueScheme: schemes => `${schemes.join(', ')} 주소만 입력할 수 있습니다.`,
  issueTel: '전화번호 형식이 올바르지 않습니다.',
  issueTooShort: min => `${min}자 이상 입력하세요.`,
  issueTooLong: max => `${max}자 이하로 입력하세요.`,
  issuePattern: '요청한 형식과 맞지 않습니다.',
}
