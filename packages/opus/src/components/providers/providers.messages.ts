/** Buttons of the confirmation dialog `AppProvider` renders for `useConfirm`. */
export interface ConfirmMessages {
  readonly accept: string
  readonly cancel: string
}

export const confirmMessages: ConfirmMessages = { accept: 'Confirm', cancel: 'Cancel' }

export const confirmMessagesKo: ConfirmMessages = { accept: '확인', cancel: '취소' }
