import type { TextInputMessages } from './text-input.messages'

/** The texts for what every text input can ask for: a value, a length and a pattern. */
export type TextConstraintMessages = Pick<TextInputMessages, 'issueMissing' | 'issueTooShort' | 'issueTooLong' | 'issuePattern'>

/** The texts for the format an email, URL or phone field asks for. */
export type TextFormatMessages = Pick<TextInputMessages, 'issueEmail' | 'issueURL' | 'issueScheme' | 'issueTel'>

/** The texts for a typed text a number, quantity or spin button field cannot take. */
export type NumberIssueMessages = Pick<TextInputMessages, 'issueNumber' | 'issueNumberRange' | 'issueNumberStep'>

/** Schemes whose address carries a host after `//`, so `scheme://example.com` is an address a person can type. */
export const authoritySchemes: ReadonlySet<string> = /* @__PURE__ */ new Set(['http', 'https', 'ftp', 'ftps', 'sftp', 'ws', 'wss', 'ssh'])

// Apart from each other and from the other texts of the area, so a plain text field carries only its own.
export const textConstraintMessages: TextConstraintMessages = {
  issueMissing: 'Enter a value.',
  issueTooShort: min => `Enter at least ${min} characters.`,
  issueTooLong: max => `Enter at most ${max} characters.`,
  issuePattern: 'Match the requested format.',
}

export const textFormatMessages: TextFormatMessages = {
  issueEmail: 'Enter an email address, for example name@example.com.',
  issueURL: scheme => authoritySchemes.has(scheme) ? `Enter a full web address, for example ${scheme}://example.com.` : `Enter a full address that starts with ${scheme}:.`,
  issueScheme: schemes => `Only ${schemes.join(', ')} addresses are accepted.`,
  issueTel: 'Enter a valid phone number.',
}

export const numberIssueMessages: NumberIssueMessages = {
  issueNumber: 'Enter a number.',
  issueNumberRange: (min, max) => min && max ? `Enter ${min} to ${max}.`
    : min ? `Enter ${min} or more.` : max ? `Enter ${max} or less.` : 'This number is outside the allowed range.',
  issueNumberStep: step => step ? `Enter a value in steps of ${step}.` : 'Enter a value on a step.',
}
