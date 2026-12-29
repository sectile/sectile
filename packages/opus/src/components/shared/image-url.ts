import { inject } from 'vue'

/** A picture, and the width in pixels that a service is to give it. */
export interface ImageURLRequest {
  readonly src: string
  readonly width: number
}

/** Gives the address of a picture in a width. An address that it returns unchanged is used as it is. */
export type ImageURLResolver = (request: ImageURLRequest) => string

export interface PictureSource {
  readonly src?: string | undefined
  readonly srcset?: string | undefined
}

// Keep the provider key stable across builds of the Nuxt module and UI library.
export const imageURLKey = '@sectile/opus/image-url'

export function useImageURL() {
  return inject<ImageURLResolver | undefined>(imageURLKey, undefined)
}

// The widths a picture is offered in when the page decides its size.
const widths = [160, 320, 480, 640, 960, 1280, 1920, 2560, 3840]

/**
 * The addresses of a picture for the width it is shown in: for a fixed width that width and twice as much, and with
 * `sizes` every width up to twice the given one. A picture with a `srcset` of its own keeps it.
 */
export function resolvePicture(
  resolve: ImageURLResolver | undefined,
  { src, srcset, sizes, width }: PictureSource & { readonly sizes?: string | undefined; readonly width?: number | string | undefined },
): PictureSource {
  const size = Math.ceil(Number(width)), fixed = size > 0
  if (!resolve || !src || srcset !== undefined || !fixed && !sizes || /^(?:blob|data):/iu.test(src)) return { src, srcset }
  const largest = fixed ? 2 * size : Infinity
  const offered = sizes ? widths.filter(candidate => candidate < largest) : [size]
  if (fixed) offered.push(largest)
  const addresses = offered.map(candidate => resolve({ src, width: candidate }))
  if (addresses.every(address => address === src)) return { src, srcset }
  return {
    src: addresses.at(-1),
    // A space would end the address within the list.
    srcset: addresses.map((address, index) => `${address.replaceAll(/\s/gu, '%20')} ${sizes ? `${offered[index]}w` : `${index + 1}x`}`).join(', '),
  }
}
