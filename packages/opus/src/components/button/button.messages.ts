export interface ButtonMessages {
  /** Interval action button description while its cooldown blocks a manual run. */
  readonly manualIn: (seconds: number) => string
  /** Interval action button description before its next automatic run. */
  readonly autoIn: (seconds: number) => string
  /** Accessible name of an interval action button that shows only its countdown. */
  readonly run: string
}

export const buttonMessages: ButtonMessages = {
  manualIn: seconds => `Manual action available in ${seconds}s.`,
  autoIn: seconds => `Automatic action in ${seconds}s.`,
  run: 'Run action',
}

export const buttonMessagesKo: ButtonMessages = {
  manualIn: seconds => `${seconds}초 후 직접 실행 가능.`,
  autoIn: seconds => `${seconds}초 후 자동 실행.`,
  run: '실행',
}
