import { failResult, okResult, type Result } from '@sectile/core/result'

export type ImageStatus = 'empty' | 'loading' | 'ready' | 'error'
export type ImageErrorCode = 'dom.image-invalid' | 'dom.image-unavailable' | 'dom.image-disposed' | 'dom.image-reentrant'
export interface ImageSnapshot {
  readonly connected: boolean
  readonly status: ImageStatus
  readonly currentSrc: string
  readonly naturalWidth: number
  readonly naturalHeight: number
  /** Whether the image waits for the others of its group, so the page does not show it yet. */
  readonly held: boolean
}
export interface ImageOptions {
  readonly element: HTMLImageElement
  readonly onChange: (snapshot: ImageSnapshot) => void
  /** The images that this one appears with. */
  readonly group?: ImageGroup | undefined
  /**
   * The element is markup of a server that renders the images of a group hidden. The page shows them by itself after
   * three seconds, so from then on the group does not hold them back.
   */
  readonly prerendered?: boolean | undefined
}
export interface ImageConnection {
  getSnapshot(): ImageSnapshot
  /** Revoke old facts before changing a source; native events stay suspended until refresh. */
  invalidate(): Result<void, ImageErrorCode>
  /** Observe the patched element. An unchanged completed request is not decoded again. */
  refresh(): Result<void, ImageErrorCode>
  /** Does not mutate attributes, abort native requests, or cancel native decode promises. */
  disconnect(): void
}
export interface ImageGroup {
  /** Holds an image back until the group appears, which calls `show` once. */
  hold(element: HTMLImageElement, show: () => void): ImageHold
}
export interface ImageHold {
  /** The image has come or failed. */
  settle(): void
  /** The image leaves without having come, and nobody waits for it any more. */
  release(): void
}

const retired: ImageSnapshot = /* @__PURE__ */ Object.freeze({ connected: false, status: 'empty', currentSrc: '', naturalWidth: 0, naturalHeight: 0, held: false })
const failure = (code: ImageErrorCode, message: string): Result<never, ImageErrorCode> => failResult('construction', code, message)
interface ImageInput {
  readonly src: string; readonly srcset: string; readonly sizes: string
  readonly crossOrigin: string | null; readonly referrerPolicy: string; readonly currentSrc: string
}
interface DecodeTicket { complete: ((succeeded: boolean) => void) | undefined }
const readInput = (image: HTMLImageElement): ImageInput => ({
  src: image.src, srcset: image.srcset, sizes: image.sizes,
  crossOrigin: image.crossOrigin, referrerPolicy: image.referrerPolicy, currentSrc: image.currentSrc,
})
const sameInput = (a: ImageInput | undefined, b: ImageInput): boolean => a !== undefined
  && a.src === b.src && a.srcset === b.srcset && a.sizes === b.sizes
  && a.crossOrigin === b.crossOrigin && a.referrerPolicy === b.referrerPolicy && a.currentSrc === b.currentSrc

const throwLater = (error: unknown): void => queueMicrotask(() => { throw error })

// Pending native promises retain only revocable ports, not the image owner.
function observeDecode(promise: Promise<void>, ticket: DecodeTicket): void {
  const deliver = (succeeded: boolean): void => {
    try { ticket.complete?.(succeeded) }
    catch (error) { throwLater(error) }
  }
  void promise.then(() => deliver(true), () => deliver(false))
}

/** Observe one caller-owned native image, without a second image, fetch, or source cache. */
export function connectImage(options: ImageOptions): Result<ImageConnection, ImageErrorCode> {
  const image = options.element
  if (!image || image.nodeType !== 1 || image.localName !== 'img'
    || image.namespaceURI !== 'http://www.w3.org/1999/xhtml' || typeof options.onChange !== 'function') {
    return failure('dom.image-invalid', 'Image observation requires an HTML image and subscriber')
  }
  if (typeof image.decode !== 'function') return failure('dom.image-unavailable', 'Native image decoding is unavailable')
  return ImageOwner.connect(options)
}

/**
 * How long an image that has come waits for the others, in milliseconds. CSS Fonts recommends as much for text that
 * waits for its font.
 */
const GROUP_LIMIT = 3000

/**
 * Images that appear together: once each of them has come or failed, or three seconds after the first. Images that are
 * held later form the next batch. When the first image of a batch comes, the lazy ones within a screen of the viewport
 * load at once; those farther away are not waited for and appear with their own neighbors.
 *
 * Holding, settling and releasing an image take constant time, apart from the first image of a batch and the one that
 * completes it, which visit the images held. A group owns one timer at most, and none while no image has come.
 */
export function createImageGroup(): ImageGroup {
  return new ImageGroupOwner()
}

interface HeldImage {
  readonly element: HTMLImageElement
  readonly show: () => void
  state: 'awaited' | 'far' | 'settled'
  /** The group made the browser load this lazy image at once. */
  hurried: boolean
}

class ImageGroupOwner implements ImageGroup {
  readonly #held = new Set<HeldImage>()
  #awaited = 0
  #timer: ReturnType<typeof setTimeout> | undefined

  hold(element: HTMLImageElement, show: () => void): ImageHold {
    const image: HeldImage = { element, show, state: 'awaited', hurried: false }
    this.#held.add(image)
    this.#awaited++
    if (this.#timer !== undefined) this.#hurry(image)
    return { settle: () => this.#settle(image), release: () => this.#release(image) }
  }

  #settle(image: HeldImage): void {
    if (image.state === 'settled' || !this.#held.has(image)) return
    const awaited = image.state === 'awaited'
    image.state = 'settled'
    if (awaited) this.#awaited--
    if (this.#timer === undefined) {
      for (const other of this.#held) this.#hurry(other)
      this.#timer = setTimeout(() => this.#show(true), GROUP_LIMIT)
    }
    if (this.#awaited === 0) this.#show(false)
  }

  #release(image: HeldImage): void {
    if (!this.#held.delete(image)) return
    calm(image)
    if (image.state === 'awaited') this.#awaited--
    if (this.#awaited === 0 && this.#timer !== undefined) this.#show(false)
  }

  /** Decides whether an image that has not come belongs to the batch, and makes the browser load it if it does. */
  #hurry(image: HeldImage): void {
    if (image.state === 'settled') return
    const near = image.hurried || image.element.loading !== 'lazy' || isNear(image.element)
    if (near !== (image.state === 'awaited')) {
      image.state = near ? 'awaited' : 'far'
      this.#awaited += near ? 1 : -1
    }
    if (near && image.element.loading === 'lazy') {
      image.element.loading = 'eager'
      image.hurried = true
    }
  }

  #show(late: boolean): void {
    clearTimeout(this.#timer)
    this.#timer = undefined
    const shown: HeldImage[] = []
    for (const image of this.#held) {
      if (image.state === 'settled' || late && image.state === 'awaited') shown.push(image)
    }
    for (const image of shown) {
      this.#held.delete(image)
      calm(image)
    }
    if (late) this.#awaited = 0
    for (const { show } of shown) {
      try { show() }
      catch (error) { throwLater(error) }
    }
  }
}

/** Gives the image the way of loading that its owner chose. A load that has begun goes on. */
function calm(image: HeldImage): void {
  if (!image.hurried) return
  image.hurried = false
  image.element.loading = 'lazy'
}

/** Whether an element is laid out within one screen of the viewport. */
function isNear(element: HTMLElement): boolean {
  const view = element.ownerDocument.defaultView
  if (view === null || element.getClientRects().length === 0) return false
  const { top, right, bottom, left } = element.getBoundingClientRect(), { innerWidth, innerHeight } = view
  return bottom > -innerHeight && top < 2 * innerHeight && right > -innerWidth && left < 2 * innerWidth
}

class ImageOwner implements ImageConnection {
  #element: HTMLImageElement | undefined
  #subscriber: ImageOptions['onChange'] | undefined
  #group: ImageGroup | undefined
  #prerendered: boolean
  #hold: ImageHold | undefined
  #input: ImageInput | undefined
  #ticket: DecodeTicket | undefined
  #snapshot: ImageSnapshot = retired
  #listening = 0
  #invalidated = true
  #busy = false
  readonly #changed = (event?: Event): void => {
    if (!this.#element || this.#invalidated || this.#busy) return
    this.#busy = true
    try { this.#inspect(event?.type === 'load' ? 'load' : 'error') }
    finally { this.#busy = false }
  }

  private constructor({ element, onChange, group, prerendered = false }: ImageOptions) {
    this.#element = element; this.#subscriber = onChange
    this.#group = group; this.#prerendered = prerendered
  }
  static connect(options: ImageOptions): Result<ImageConnection, ImageErrorCode> {
    const owner = new ImageOwner(options), image = options.element
    try {
      owner.#listening = 1; image.addEventListener('load', owner.#changed)
      owner.#listening = 2; image.addEventListener('error', owner.#changed)
    } catch {
      owner.disconnect()
      return failure('dom.image-unavailable', 'Native image events could not be observed')
    }
    try { owner.refresh() }
    catch (error) { owner.disconnect(); throw error }
    return okResult(owner)
  }
  getSnapshot(): ImageSnapshot { return this.#snapshot }
  invalidate(): Result<void, ImageErrorCode> {
    if (!this.#element) return failure('dom.image-disposed', 'Image observation is disconnected')
    if (this.#busy) return failure('dom.image-reentrant', 'Image publication cannot be reentered')
    this.#busy = true
    try {
      this.#invalidated = true; this.#input = undefined; this.#cancelDecode(); this.#release()
      this.#publish('loading', '')
      return okResult(undefined)
    } finally { this.#busy = false }
  }
  refresh(): Result<void, ImageErrorCode> {
    if (!this.#element) return failure('dom.image-disposed', 'Image observation is disconnected')
    if (this.#busy) return failure('dom.image-reentrant', 'Image publication cannot be reentered')
    this.#busy = true
    try {
      if (this.#invalidated) { this.#invalidated = false; this.#enter(this.#element) }
      this.#inspect('refresh')
      return okResult(undefined)
    } finally { this.#busy = false }
  }
  disconnect(): void {
    const image = this.#element, listening = this.#listening
    this.#element = undefined; this.#subscriber = undefined; this.#input = undefined
    this.#listening = 0; this.#invalidated = true; this.#cancelDecode(); this.#snapshot = retired
    this.#release(); this.#group = undefined
    if (!image) return
    try { if (listening >= 1) image.removeEventListener('load', this.#changed) }
    finally { if (listening >= 2) image.removeEventListener('error', this.#changed) }
  }
  /** Waits for the group, unless the picture is there already: from the cache, or on a page that shows it by now. */
  #enter(image: HTMLImageElement): void {
    const prerendered = this.#prerendered
    this.#prerendered = false
    if (prerendered ? performance.now() > GROUP_LIMIT : image.complete) return
    this.#hold = this.#group?.hold(image, () => {
      if (!this.#element) return
      this.#hold = undefined
      const { status, currentSrc, naturalWidth, naturalHeight } = this.#snapshot, wasBusy = this.#busy
      this.#busy = true
      try { this.#publish(status, currentSrc, naturalWidth, naturalHeight) }
      finally { this.#busy = wasBusy }
    })
  }
  #release(): void {
    const hold = this.#hold
    this.#hold = undefined
    hold?.release()
  }
  #cancelDecode(): void {
    if (this.#ticket) this.#ticket.complete = undefined
    this.#ticket = undefined
  }
  #inspect(cause: 'refresh' | 'load' | 'error'): void {
    const image = this.#element
    if (!image) return
    const input = readInput(image), changed = !sameInput(this.#input, input), { status, naturalWidth, naturalHeight } = this.#snapshot
    if (changed) { this.#cancelDecode(); this.#input = input }
    if (image.complete && !input.src && !input.srcset && !input.currentSrc) {
      this.#cancelDecode(); this.#release(); this.#publish('empty', ''); return
    }
    if (!image.complete) {
      this.#cancelDecode(); this.#publish('loading', input.currentSrc); return
    }
    // A browser can report a load that was complete, and decoded, before it was observed.
    const known = cause === 'refresh' ? status === 'ready' || status === 'error'
      : cause === 'load' && status === 'ready' && image.naturalWidth === naturalWidth && image.naturalHeight === naturalHeight
    if (this.#ticket || !changed && known) return
    this.#publish('loading', input.currentSrc)
    if (!this.#element) return
    const ticket: DecodeTicket = { complete: undefined }
    this.#ticket = ticket
    ticket.complete = (succeeded) => this.#finish(ticket, input, succeeded)
    try { observeDecode(image.decode(), ticket) }
    catch { this.#finish(ticket, input, false) }
  }
  #finish(ticket: DecodeTicket, input: ImageInput, succeeded: boolean): void {
    const image = this.#element
    if (!image || this.#invalidated || this.#ticket !== ticket) return
    this.#cancelDecode()
    const wasBusy = this.#busy; this.#busy = true
    try {
      if (!sameInput(input, readInput(image)) || !image.complete) { this.#inspect('refresh'); return }
      this.#publish(succeeded ? 'ready' : 'error', input.currentSrc,
        succeeded ? image.naturalWidth : 0, succeeded ? image.naturalHeight : 0)
      this.#hold?.settle()
    } finally { this.#busy = wasBusy }
  }
  #publish(status: ImageStatus, currentSrc: string, naturalWidth = 0, naturalHeight = 0): void {
    const old = this.#snapshot, held = this.#hold !== undefined
    if (old.connected && old.status === status && old.currentSrc === currentSrc
      && old.naturalWidth === naturalWidth && old.naturalHeight === naturalHeight && old.held === held) return
    this.#snapshot = Object.freeze({ connected: true, status, currentSrc, naturalWidth, naturalHeight, held })
    try { this.#subscriber?.(this.#snapshot) }
    catch (error) { this.disconnect(); throw error }
  }
}
