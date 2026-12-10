import { connectLayoutBasis, type LayoutBasisOptions, type LayoutBasisSnapshot } from '@sectile/dom/layout-basis'
import { unwrap } from '@sectile/core/result'
import { readonly, shallowRef, watch, type ShallowRef } from 'vue'

export type { LayoutBasisOptions, LayoutBasisPadding, LayoutBasisSize, LayoutBasisSnapshot } from '@sectile/dom/layout-basis'

/** The observed boundary; the snapshot ref replaces `onChange`. */
export type LayoutBasisSource = Omit<LayoutBasisOptions, 'onChange'>

const unavailable: LayoutBasisSnapshot = /* @__PURE__ */ Object.freeze({ connected: false })

/**
 * Observe one layout boundary through `@sectile/dom/layout-basis`. The source is read reactively;
 * a change to anything it reads reconnects, and `undefined` disconnects. The snapshot reports
 * `connected: false` while nothing is observed, including where no native ResizeObserver exists.
 */
export function useLayoutBasis(source: () => LayoutBasisSource | undefined): Readonly<ShallowRef<LayoutBasisSnapshot>> {
  const snapshot = shallowRef<LayoutBasisSnapshot>(unavailable)
  watch(source, (next, _previous, onCleanup) => {
    if (next === undefined) { snapshot.value = unavailable; return }
    const result = connectLayoutBasis({ ...next, onChange: value => { snapshot.value = value } })
    // Without a native observer the boundary stays unmeasured rather than failing the component.
    if (!result.ok && result.error.code === 'dom.layout-basis-unavailable') { snapshot.value = unavailable; return }
    const connection = unwrap(result)
    onCleanup(() => {
      connection.disconnect()
      snapshot.value = unavailable
    })
  }, { immediate: true, flush: 'post' })
  return readonly(snapshot) as Readonly<ShallowRef<LayoutBasisSnapshot>>
}
