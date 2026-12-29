import { shallowRef, watch, type Ref, type WatchSource } from 'vue'

type Axis = 'horizontal' | 'vertical'
const labelGap = 4

export function useRulerLabels(
  root: Readonly<Ref<Element | null>>,
  layout: WatchSource<unknown>,
  axis: () => Axis | undefined = () => undefined,
  clipped: () => boolean = () => false,
) {
  const hidden = shallowRef(new Set<string>())

  watch([root, layout, axis, clipped], ([target, , orientation, clip], _, onCleanup) => {
    if (!target) return
    const viewport = clip ? target.parentElement ?? target : target
    const labels = [...target.querySelectorAll('[data-ruler-label]')]
    const checkX = orientation !== 'vertical'
    const checkY = orientation !== 'horizontal'

    function fit() {
      const bounds = viewport.getBoundingClientRect()
      const positions = labels.map(label => ({
        key: label.getAttribute('data-ruler-label')!,
        priority: Number(label.getAttribute('data-priority')),
        box: label.getBoundingClientRect(),
      }))
      positions.sort((a, b) => b.priority - a.priority || (checkX ? a.box.left - b.box.left : a.box.top - b.box.top))

      const visible: DOMRect[] = []
      const excluded = new Set<string>()
      for (const { key, box } of positions) {
        const inside = (!checkX || (box.left >= bounds.left && box.right <= bounds.right))
          && (!checkY || (box.top >= bounds.top && box.bottom <= bounds.bottom))
        const overlaps = visible.some(other =>
          (!checkX || (box.left < other.right + labelGap && box.right + labelGap > other.left))
          && (!checkY || (box.top < other.bottom + labelGap && box.bottom + labelGap > other.top)))
        if (inside && !overlaps) visible.push(box)
        else excluded.add(key)
      }
      hidden.value = excluded
    }

    fit()
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(fit)
      // A canvas that is resized draws other labels while the browser reports its size. Observed at once, they would be
      // reported in the same frame, which the browser refuses with an error on the window.
      const frame = requestAnimationFrame(() => {
        observer.observe(viewport)
        for (const label of labels) observer.observe(label)
      })
      onCleanup(() => {
        cancelAnimationFrame(frame)
        observer.disconnect()
      })
    }
  }, { flush: 'post' })

  return hidden
}
