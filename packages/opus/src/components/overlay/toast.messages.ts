/** Names that assistive technology reads for a toast; the application writes the toast itself. */
export interface ToastMessages {
  /** Close button of a toast. */
  readonly close: string
  /** Region that shows the toasts. */
  readonly region: string
}

export const toastMessages: ToastMessages = { close: 'Dismiss notification', region: 'Notifications' }

export const toastMessagesKo: ToastMessages = { close: '알림 닫기', region: '알림' }
