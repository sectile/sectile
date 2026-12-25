/** One polite live region beside an element, which a screen reader reads as its text changes. */
export interface LiveRegion {
  /** Queues a message. An empty one takes back what was said, so that nothing outdated stays to be read. */
  announce(message: string): void
  dispose(): void
}

/**
 * A region after `root`. A trailing throttle joins the messages of a burst, so only its last one is read. The caller
 * owns the region and at most one timer; disposal removes both, and a late timer does nothing.
 */
export function createLiveRegion(root: HTMLElement, options: { readonly scope: string; readonly throttleMs: number }): LiveRegion {
  let region: HTMLElement | null = null
  let pending: string | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let generation = 0

  // A region must exist before its text changes to be read, so it is created with the connection and, if the root was
  // detached then, on the first message that finds it attached.
  const ensure = (): HTMLElement | null => {
    if (region !== null) return region
    if (root.parentNode === null) return null
    const element = root.ownerDocument.createElement('div')
    element.setAttribute('role', 'status')
    element.setAttribute('aria-live', 'polite')
    element.setAttribute('aria-atomic', 'true')
    element.setAttribute('data-scope', root.getAttribute('data-scope') ?? options.scope)
    element.setAttribute('data-part', 'live-region')
    const style = element.style
    style.position = 'absolute'
    style.width = '1px'
    style.height = '1px'
    style.padding = '0'
    style.margin = '-1px'
    style.overflow = 'hidden'
    style.clipPath = 'inset(50%)'
    style.whiteSpace = 'nowrap'
    root.after(element)
    region = element
    return element
  }
  const cancel = (): void => {
    if (timer !== null) clearTimeout(timer)
    timer = null
    pending = null
  }
  const flush = (owner: number): void => {
    timer = null
    if (owner !== generation || pending === null) return
    const text = pending
    pending = null
    const target = ensure()
    if (target !== null) target.textContent = text
  }
  ensure()
  return {
    announce(message) {
      ensure()
      if (message === '') {
        cancel()
        if (region !== null && region.textContent !== '') region.textContent = ''
        return
      }
      pending = message
      if (timer === null) {
        const owner = generation
        timer = setTimeout(() => flush(owner), options.throttleMs)
      }
    },
    dispose() {
      generation++
      cancel()
      region?.remove()
      region = null
    },
  }
}
