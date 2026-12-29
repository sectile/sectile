export interface ImageLoadDetails {
  /** The address that the browser chose, one of `srcset` or `src`. */
  readonly src: string
  /** The size of the picture itself, in pixels. */
  readonly width: number
  readonly height: number
}

export interface ImageErrorDetails {
  readonly src: string
}
