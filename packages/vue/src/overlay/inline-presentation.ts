/**
 * Shows the retained, closed content of an overlay as a region of the page, and hands the same element back to the
 * overlay when it is needed there. A family passes it to the overlay root as a value.
 */
import { nextTick, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import type { DOMLayerPresentationSnapshot } from '@sectile/dom/dialog'
import type { AnchorElement } from '@sectile/dom/position'
import { focusedElementOf } from '../internal/focus.js'

export interface InlinePresentationContext {
  readonly props: {
    readonly inline?: boolean | undefined
    readonly open?: boolean | undefined
    readonly defaultOpen: boolean
    readonly unmountOnExit?: boolean | undefined
    readonly restoreFocus?: boolean | undefined
  }
  readonly controlled: boolean
  readonly open: Ref<boolean>
  readonly active: Readonly<ShallowRef<boolean>>
  readonly trigger: Readonly<ShallowRef<AnchorElement | undefined>>
  readonly content: Readonly<ShallowRef<HTMLElement | undefined>>
  readonly presentation: Readonly<ShallowRef<DOMLayerPresentationSnapshot | undefined>>
  readonly destroyed: () => boolean
  readonly restoreFocusTarget: () => AnchorElement | undefined
  readonly disconnect: () => void
  readonly scheduleConnect: () => void
}

export interface InlinePresentation {
  /** The content is a region now. Lags the prop while the overlay is still open or leaving. */
  readonly inline: Readonly<ShallowRef<boolean>>
  /** Registers its watchers; call it after the root has registered the ones that accept the open state. */
  start(): void
  /** Returns to the overlay before an opening that changed together with the prop is accepted. */
  yield(): void
  /** Follows the accepted open state. */
  follow(open: boolean, previous: boolean): void
  /** Drops the focus it kept for a return. */
  forget(): void
}

export type CreateInlinePresentation = (context: InlinePresentationContext) => InlinePresentation

export const createInlinePresentation: CreateInlinePresentation = (context) => {
  const { props, open, active, trigger, content, presentation } = context
  const requested = (): boolean => props.inline === true
  const validate = (): void => {
    if (requested() && (props.open === true || props.defaultOpen || props.unmountOnExit === true)) {
      throw new TypeError('Inline Drawer presentation requires closed, retained content.')
    }
  }
  validate()
  const inline = shallowRef(requested())
  let origin: { readonly panel: HTMLElement; readonly target: HTMLElement; armed: boolean } | undefined

  const enterOverlay = (): void => {
    const panel = content.value, focused = focusedElementOf(panel)
    origin = active.value && props.restoreFocus && panel && focused && panel.contains(focused)
      ? { panel, target: focused, armed: false } : undefined
    inline.value = false
  }
  const returnFocus = async (next: boolean): Promise<void> => {
    if (!next) return
    const pending = origin; origin = undefined
    if (!pending?.armed) return
    await nextTick()
    if (context.destroyed() || !inline.value || open.value || !active.value || !props.restoreFocus || content.value !== pending.panel) return
    const panel = pending.panel, document = panel.ownerDocument
    const focused = focusedElementOf(panel)
    if (focused && focused !== document.body && focused !== document.documentElement && !panel.contains(focused)) return
    for (const target of [context.restoreFocusTarget(), trigger.value, pending.target]) {
      if (!target || !panel.contains(target) || !target.isConnected || target.closest('[hidden],[inert],[aria-hidden="true"],:disabled')) continue
      if (!isRendered(target)) continue
      target.focus({ preventScroll: true })
      break
    }
  }
  const change = (): void => {
    validate()
    const next = requested()
    if (next === inline.value) return
    // Controlled refusal and retained exit paint belong to the incumbent owner.
    if (next && (open.value || presentation.value?.phase === 'active' || presentation.value?.phase === 'exiting')) return
    if (next) {
      context.disconnect()
      inline.value = true
      return
    }
    enterOverlay()
    // A rejected inline opening may leave the controlled prop unchanged.
    // The new overlay owner admits that current value, not a stale local copy.
    if (context.controlled && props.open !== undefined) open.value = props.open
    context.scheduleConnect()
  }

  return {
    inline,
    start: () => {
      watch(inline, returnFocus, { flush: 'post' })
      watch([requested, () => props.unmountOnExit, () => props.open, () => props.defaultOpen, open, () => presentation.value?.phase], change)
    },
    yield: () => {
      validate()
      if (!inline.value || requested()) return
      enterOverlay()
      context.scheduleConnect()
    },
    follow: (next, previous) => {
      if (origin === undefined) return
      if (next) origin.armed = false
      else if (previous && requested()) origin.armed = true
      else origin = undefined
    },
    forget: () => { origin = undefined },
  }
}

function isRendered(target: Element): boolean {
  const view = target.ownerDocument.defaultView
  for (let node: Element | null = target; node; node = node.parentElement) {
    const style = view?.getComputedStyle(node)
    if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse' || style?.contentVisibility === 'hidden') return false
  }
  return true
}
