/** Text of content that is loaded: the wait for it, nothing to show, and a failure. */
export interface AsyncContentMessages {
  /** Shown and announced once a first load takes longer than a moment. */
  readonly loading: string
  /** Announced when content arrives after a wait that was announced. */
  readonly loaded: string
  /** Shown and announced when there is nothing to show. */
  readonly empty: string
  /** Shown and announced after a failed request, also while earlier content stays. */
  readonly error: string
  /** Asks again after a failed request. */
  readonly retry: string
}

export const asyncContentMessages: AsyncContentMessages = {
  loading: 'Loading…',
  loaded: 'Loaded.',
  empty: 'Nothing to show.',
  error: 'Couldn’t load the content.',
  retry: 'Try again',
}

export const asyncContentMessagesKo: AsyncContentMessages = {
  loading: '불러오는 중…',
  loaded: '불러왔습니다.',
  empty: '표시할 내용이 없습니다.',
  error: '내용을 불러오지 못했습니다.',
  retry: '다시 시도',
}
