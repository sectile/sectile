/** Built-in overlay text; `OverlayMessages` is the per-controller loading and error text. */
export interface OverlayPanelMessages {
  /** Close button of a dialog, drawer or popover panel. */
  readonly close: string
  /** Handle that moves a movable panel and opens its move controls. */
  readonly move: string
  readonly moveLeft: string
  readonly moveRight: string
  readonly moveUp: string
  readonly moveDown: string
  readonly moveToCenter: string
  /** Feedback while an overlay controller loads its content. */
  readonly loading: string
  /** Feedback when an overlay controller fails to load its content. */
  readonly loadFailed: string
  /** Cancels loading overlay content. */
  readonly cancel: string
  /** Loads overlay content again after a failure. */
  readonly retry: string
}

export const overlayMessages: OverlayPanelMessages = {
  close: 'Close',
  move: 'Move panel',
  moveLeft: 'Move left',
  moveRight: 'Move right',
  moveUp: 'Move up',
  moveDown: 'Move down',
  moveToCenter: 'Move to center',
  loading: 'Loading…',
  loadFailed: 'Couldn’t load the content.',
  cancel: 'Cancel',
  retry: 'Try again',
}

export const overlayMessagesKo: OverlayPanelMessages = {
  close: '닫기',
  move: '패널 이동',
  moveLeft: '왼쪽으로 이동',
  moveRight: '오른쪽으로 이동',
  moveUp: '위로 이동',
  moveDown: '아래로 이동',
  moveToCenter: '가운데로 이동',
  loading: '불러오는 중…',
  loadFailed: '내용을 불러오지 못했습니다.',
  cancel: '취소',
  retry: '다시 시도',
}
