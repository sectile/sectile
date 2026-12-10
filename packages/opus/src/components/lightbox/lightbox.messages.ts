export interface LightboxMessages {
  /** Dialog title of the media viewer. */
  readonly title: string
  readonly previous: string
  readonly next: string
  readonly close: string
  /** Group of the thumbnail buttons. */
  readonly thumbnails: string
  /** Shown when the current media fails to load. */
  readonly error: string
  readonly download: string
}

export const lightboxMessages: LightboxMessages = {
  title: 'Media viewer', previous: 'Previous media', next: 'Next media', close: 'Close',
  thumbnails: 'Media thumbnails', error: 'Could not load the media.', download: 'Download current media',
}

export const lightboxMessagesKo: LightboxMessages = {
  title: '미디어 보기', previous: '이전 미디어', next: '다음 미디어', close: '닫기',
  thumbnails: '미디어 썸네일', error: '미디어를 불러오지 못했습니다.', download: '현재 미디어 다운로드',
}
