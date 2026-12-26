/**
 * Presents an overlay as a modal sheet at the bottom of the viewport while its root has `sheet`. Only the families that
 * switch pass this to the shared overlay root.
 */
import { computed, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { edgePlacement, type SwipeToDismiss } from '@sectile/dom/placement'
import { SectileResultError } from '@sectile/core/result'
import type { OverlayElementPart, PopupConnection } from './overlay-root.js'

export interface SheetRootProps {
  /**
   * Presents the open overlay as a modal sheet at the bottom of the viewport. It can change while the overlay is open.
   * Default false.
   */
  readonly sheet?: boolean
}
export interface SheetRootSlotProps {
  /** True while the overlay is presented as a sheet, also while that sheet leaves. A closed root is never a sheet. */
  readonly sheet: boolean
}
export const sheetProps = { sheet: { type: Boolean, default: false } } as const

export interface SheetOptions {
  readonly props: { readonly sheet?: boolean | undefined; readonly open?: boolean | undefined; readonly hover?: unknown }
  /** The base placement has no backdrop, so the Overlay part belongs to the sheet. */
  readonly anchored: boolean
  readonly open: Readonly<Ref<boolean>>
  readonly connection: Readonly<ShallowRef<PopupConnection | undefined>>
  /** Whether a part still plays its exit. */
  readonly present: () => boolean
}

export interface Sheet {
  readonly presented: ComputedRef<boolean>
  /** Takes a part that only the sheet uses; false leaves it to the root. */
  register(part: OverlayElementPart, element: Element | undefined): boolean
  /** Lets a swipe close the sheet until the returned disposer runs. */
  registerSwipe(swipe: SwipeToDismiss): () => void
  /** Hands the current value to the connection. A closed one is told too, so that it opens as a sheet at once. */
  sync(): void
}
export type CreateSheet = (options: SheetOptions) => Sheet

export const createSheet: CreateSheet = ({ props, anchored, open, connection, present }) => {
  const backdrop = shallowRef<HTMLElement>()
  const handle = shallowRef<HTMLElement>()
  const swipe = shallowRef<SwipeToDismiss>()
  // The overlay has no anchor to return to, so it stays a sheet.
  const kept = shallowRef(false)
  // A resting pointer never opens a sheet.
  const wanted = (): boolean => props.sheet === true && props.hover === undefined
  const presented = computed<boolean>((previous) => {
    if (!open.value) return previous === true && present()
    // A close that comes with this render is not accepted yet, and leaves in the placement it has.
    return props.open === false ? previous === true : wanted() || kept.value
  })
  const sync = (): void => {
    const current = connection.value
    if (current?.syncPlacement === undefined) return
    const result = wanted() ? current.syncPlacement(edgePlacement({ swipe: swipe.value }), {
      handle: handle.value, ...(anchored ? { backdrop: backdrop.value } : {}),
    }) : current.syncPlacement(null)
    const missing = !result.ok && result.error.code === 'dom.placement-anchor-missing'
    // A connection made for `hover` refuses every sheet; the one that replaces it follows.
    if (!result.ok && !missing && result.error.code !== 'dom.placement-unsupported') throw new SectileResultError(result.error)
    if (missing && !kept.value) console.warn('[Sectile] The overlay stays a sheet because it has no anchor to return to.')
    kept.value = missing
  }
  watch([backdrop, handle, swipe], sync, { flush: 'post' })
  return {
    presented, sync,
    register: (part, element) => {
      if (part === 'handle') handle.value = element as HTMLElement | undefined
      else if (part === 'overlay' && anchored) backdrop.value = element as HTMLElement | undefined
      else return false
      return true
    },
    registerSwipe: (value) => {
      swipe.value = value
      return () => { if (swipe.value === value) swipe.value = undefined }
    },
  }
}
