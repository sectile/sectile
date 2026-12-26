import { computed, shallowRef, watch } from 'vue'

/** What a scrollbar of this page takes. A stand-in is measured once, so a panel has the right inset when it first opens. */
const usual = shallowRef<number>()
let asked = false

function gutterOf(node: HTMLElement) {
  return node.offsetWidth - node.clientWidth
}

function askOnce(document: Document) {
  if (asked) return
  asked = true
  const probe = document.createElement('div')
  probe.className = 'opus-scrollbar'
  probe.style.cssText = 'position: fixed; visibility: hidden; pointer-events: none; inline-size: 100px; block-size: 100px; overflow: auto'
  const observer = new ResizeObserver(() => {
    usual.value = gutterOf(probe)
    observer.disconnect()
    probe.remove()
  })
  document.body.append(probe)
  observer.observe(probe)
}

/**
 * The width a scroller with the class `opus-scrollbar` reserves for its scrollbar, as `--opus-scroll-gutter`. It differs
 * by browser, by system setting and by zoom, and is zero where the scrollbar lies over the content. The gutter keeps
 * content in place when it starts to scroll; the surface around the scroller counts it as a part of its own inset, so
 * both sides look the same.
 */
export function useScrollGutter(viewport: () => HTMLElement | null | undefined) {
  const own = shallowRef<number>()
  const mounted = shallowRef(false)
  watch(viewport, (node, _, onCleanup) => {
    if (!node) return
    mounted.value = true
    askOnce(node.ownerDocument)
    // A hidden scroller has no size; keep what was known, so that showing it does not move the content.
    const observer = new ResizeObserver(() => { if (node.offsetWidth) own.value = gutterOf(node) })
    observer.observe(node)
    onCleanup(() => observer.disconnect())
  }, { immediate: true, flush: 'post' })
  // The server renders zero, and so does the first render here.
  return computed(() => ({ '--opus-scroll-gutter': `${own.value ?? (mounted.value ? usual.value : undefined) ?? 0}px` }))
}
