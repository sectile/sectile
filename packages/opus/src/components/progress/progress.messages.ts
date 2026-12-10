/** Timer action buttons. */
export interface ProgressMessages {
  readonly start: string
  readonly pause: string
  /** Continues a paused timer. */
  readonly resume: string
  /** Starts a completed timer again. */
  readonly restart: string
  /** Returns the timer to its start value. */
  readonly reset: string
}

export const progressMessages: ProgressMessages = {
  start: 'Start', pause: 'Pause', resume: 'Resume', restart: 'Restart', reset: 'Reset',
}

export const progressMessagesKo: ProgressMessages = {
  start: '시작', pause: '일시 정지', resume: '계속', restart: '다시 시작', reset: '초기화',
}
