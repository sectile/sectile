export interface CollectionMessages {
  readonly previousSlide: string
  readonly nextSlide: string
  /** Carousel pause button while autoplay is paused. */
  readonly startAutoplay: string
  /** Carousel pause button while autoplay runs. */
  readonly pauseAutoplay: string
  /** Group of the carousel slide indicators. */
  readonly chooseSlide: string
  /** Carousel slide indicator, named by the slide title. */
  readonly slide: (title: string) => string
}

export const collectionMessages: CollectionMessages = {
  previousSlide: 'Previous slide',
  nextSlide: 'Next slide',
  startAutoplay: 'Start autoplay',
  pauseAutoplay: 'Pause autoplay',
  chooseSlide: 'Choose a slide',
  slide: title => `Slide ${title}`,
}

export const collectionMessagesKo: CollectionMessages = {
  previousSlide: '이전 슬라이드',
  nextSlide: '다음 슬라이드',
  startAutoplay: '자동 재생 시작',
  pauseAutoplay: '자동 재생 일시 정지',
  chooseSlide: '슬라이드 선택',
  slide: title => `${title} 슬라이드`,
}
