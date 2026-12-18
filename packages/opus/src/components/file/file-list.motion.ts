import { nextTick, onScopeDispose, ref, watch } from 'vue'
import { readCssDuration } from '../../styles/css-duration'
import { observeReducedMotion, prefersReducedMotion } from '../../utils/reduced-motion'

export function useFileListMotion(
  frame: () => HTMLElement | null,
  itemCount: () => number,
) {
  const keepVisible = ref(false)
  let resize: Animation | undefined
  watch(itemCount, async (count, _, onCleanup) => {
    const outer = frame()
    const view = outer?.ownerDocument.defaultView
    if (!outer || !view || typeof outer.animate !== 'function') return

    const style = view.getComputedStyle(outer)
    const from = style.display === 'none' ? '0px' : style.blockSize
    const duration = readCssDuration(style, '--opus-motion-standard')
    const easing = style.getPropertyValue('--opus-ease-out').trim() || 'ease-out'
    const document = outer.ownerDocument
    resize?.cancel()
    resize = undefined
    const animate = duration > 0 && !prefersReducedMotion(document)
    keepVisible.value = count === 0 && animate
    if (!animate) return

    let interrupted = false
    onCleanup(() => { interrupted = true })
    await nextTick()
    if (interrupted) return

    const to = outer.isConnected && !prefersReducedMotion(document) ? view.getComputedStyle(outer).blockSize : undefined
    if (!to || from === to) {
      keepVisible.value = false
      return
    }
    const animation = outer.animate([
      { blockSize: from, overflow: 'clip' },
      { blockSize: to, overflow: 'clip' },
    ], { duration, easing })
    resize = animation
    const stopObservingMotion = observeReducedMotion(document, reduced => { if (reduced) animation.cancel() })
    const release = () => {
      stopObservingMotion?.()
      if (resize === animation) {
        resize = undefined
        keepVisible.value = false
      }
    }
    void animation.finished.then(release, release)
  })
  onScopeDispose(() => resize?.cancel())

  return { keepVisible }
}
