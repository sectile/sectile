import { toValue, watch, type MaybeRefOrGetter } from 'vue'
import { createOverflowReveal, type OverflowRevealConnection, type OverflowRevealOptions } from '@sectile/dom/overflow-reveal'

export { placeWholeText, type CutOffText, type ShownText } from '@sectile/dom/overflow-reveal'

export interface UseOverflowRevealOptions extends Omit<OverflowRevealOptions, 'root'> {
  /** The pointer and the focus are followed inside this element. */
  readonly root: MaybeRefOrGetter<HTMLElement | null | undefined>
  readonly disabled?: MaybeRefOrGetter<boolean | undefined>
}

/**
 * Shows cut-off text whole while the pointer or the keyboard focus rests on it. How it is shown is up to `show`, such
 * as a line that slides or a panel over it. It ends with the scope it was made in.
 */
export function useOverflowReveal({ root, disabled, ...options }: UseOverflowRevealOptions): Pick<OverflowRevealConnection, 'refresh'> {
  let connection: OverflowRevealConnection | undefined
  watch(() => toValue(disabled) === true ? null : toValue(root), (element, _, onCleanup) => {
    if (element == null) return
    const current = connection = createOverflowReveal({ ...options, root: element })
    onCleanup(() => {
      connection = undefined
      current.disconnect()
    })
  }, { immediate: true, flush: 'post' })
  return { refresh: () => connection?.refresh() }
}
