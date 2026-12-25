import { focusIsVisible } from './focus.js'
import { claimPointerTooltip, createHoverIntent, dismissPointerTooltip, hoverDelay, releasePointerTooltip, type PointerTooltip } from './hover-intent.js'
import { pointerRests } from './popup/popup-open-intent.js'
import type { PopupFocusHoverBinding, PopupFocusHoverHooks } from './popup/popup.connection.js'

declare const tooltipGroupBrand: unique symbol
export interface TooltipGroup { readonly [tooltipGroupBrand]: true }
export interface TooltipTimingOptions { readonly openDelay?: number | undefined; readonly closeDelay?: number | undefined; readonly group?: TooltipGroup | undefined }
interface GroupState { readonly skipDelay: number; open: number; until: number; current: PointerTooltip | undefined }
const groups = new WeakMap<TooltipGroup, GroupState>()
/** Caller-owned timing scope; it retains no element, callback or timer. */
export function createTooltipGroup(options: { readonly skipDelay?: number } = {}): TooltipGroup {
  const group = Object.freeze({}) as TooltipGroup
  groups.set(group, { skipDelay: hoverDelay(options.skipDelay, 300), open: 0, until: 0, current: undefined }); return group
}

export interface TooltipTriggerAttributesOptions { readonly id: string; readonly describedBy?: string | null | undefined; readonly active?: boolean }
export interface TooltipTriggerAttributes { readonly 'aria-describedby': string | undefined }
function descriptionTokens(value: string | null | undefined): string[] { return (value ?? '').split(/[\t\n\f\r ]+/u).filter(Boolean) }
/** Compose an author-owned description with one Tooltip association. */
export function getTooltipTriggerAttributes(options: TooltipTriggerAttributesOptions): TooltipTriggerAttributes {
  let tokens = descriptionTokens(options.describedBy)
  if (options.active === false) tokens = tokens.filter(token => token !== options.id)
  else if (options.id && !tokens.includes(options.id)) tokens.push(options.id)
  return Object.freeze({ 'aria-describedby': tokens.join(' ') || undefined })
}
/** Disconnect removes only an association added here, retaining subsequent caller edits. */
export function connectTooltipDescription(element: HTMLElement, id: string): () => void {
  let trigger: HTMLElement | undefined = element
  const before = element.getAttribute('aria-describedby'), added = !descriptionTokens(before).includes(id)
  const projected = getTooltipTriggerAttributes({ id, describedBy: before })['aria-describedby']
  if (projected === undefined) element.removeAttribute('aria-describedby'); else element.setAttribute('aria-describedby', projected)
  return (): void => {
    const owned = trigger; trigger = undefined; if (!owned || !added) return
    const value = getTooltipTriggerAttributes({ id, describedBy: owned.getAttribute('aria-describedby'), active: false })['aria-describedby']
    if (value === undefined) owned.removeAttribute('aria-describedby'); else owned.setAttribute('aria-describedby', value)
  }
}

/**
 * Native input/resource projection only; accepted open state remains with the popup controller. A tooltip without a
 * trigger belongs to a trigger group, which watches the triggers and the surface, so it binds no input of its own.
 */
export function connectTooltipInteraction(options: TooltipTimingOptions & { readonly root: HTMLElement; readonly trigger?: HTMLElement | undefined; readonly id?: string | undefined },
  hooks: PopupFocusHoverHooks): PopupFocusHoverBinding {
  const { root, trigger, id } = options
  let active = true, hovered = false, focused = false
  const openDelay = hoverDelay(options.openDelay), closeDelay = hoverDelay(options.closeDelay)
  const intent = createHoverIntent(), cancelPending = intent.cancel
  const group = options.group === undefined ? undefined : groups.get(options.group)
  if (options.group !== undefined && !group) throw new TypeError('Tooltip group must be created by createTooltipGroup.')
  let joined = false
  // The input whose opening is not accepted yet; a controlled tooltip opens after its request has returned.
  let asked: 'pointer' | 'keyboard' | undefined
  const syncOpen = (open: boolean): void => {
    if (!group || joined === open) return
    joined = open; group.open += open ? 1 : -1
    if (!open) group.until = Date.now() + group.skipDelay
  }
  const settled = (): void => {
    if (!active || asked === undefined || !hooks.readOpen()) return
    const method = asked; asked = undefined
    opened(method)
  }
  const request = (open: boolean, method: 'pointer' | 'keyboard', event?: Event): void => {
    const delay = method === 'keyboard' ? 0 : open ? group && (group.open > 0 || Date.now() < group.until) ? 0 : openDelay : closeDelay
    const apply = (): void => {
      asked = open && !hooks.readOpen() ? method : undefined
      hooks.request(open, method, event); if (!active) return
      syncOpen(hooks.readOpen()); settled()
    }
    if (delay === 0) { cancelPending(); apply() } else intent.after(apply, delay)
  }
  // Close at once, without the close delay, for presses and for a newer tooltip.
  const closeNow = (method: 'pointer' | 'keyboard', event?: Event): void => {
    cancelPending(); asked = undefined; if (!hooks.readOpen()) return
    hooks.request(false, method, event); if (active) syncOpen(hooks.readOpen())
  }
  const ownerDocument: Document | undefined = root.ownerDocument
  let openedBy: 'pointer' | 'keyboard' | undefined
  const member: PointerTooltip = {
    dismiss: () => { if (active && openedBy === 'pointer') closeNow('pointer') },
    // A closed member may still be exiting, so it is marked too; the mark clears on its next open.
    replace: (pointerOnly) => {
      const open = hooks.readOpen()
      if (!active || (open && pointerOnly && openedBy !== 'pointer')) return
      root.setAttribute('data-replaced', ''); if (open) closeNow(openedBy ?? 'pointer')
    },
  }
  const opened = (method: 'pointer' | 'keyboard'): void => {
    openedBy = method; root.removeAttribute('data-replaced')
    let failure: readonly [unknown] | undefined
    if (method === 'pointer') try { claimPointerTooltip(ownerDocument, member) } catch (error) { failure = [error] }
    if (group) {
      const previous = group.current; group.current = member
      if (previous !== member) try { previous?.replace(false) } catch (error) { failure ??= [error] }
    }
    if (failure !== undefined) throw failure[0]
  }
  const focus = (event: Event): void => {
    if (!active) return; cancelPending()
    // Pressing a trigger focuses it without a visible focus; that dismisses rather than opens.
    if (trigger !== undefined && !focusIsVisible(trigger)) { focused = false; closeNow('pointer', event); return }
    focused = true; request(true, 'keyboard', event)
  }
  const click = (event: MouseEvent): void => { if (active && event.detail > 0) closeNow('pointer', event) }
  const blur = (event: Event): void => { if (!active) return; focused = false; if (!hovered && !intent.onPath) request(false, 'keyboard', event) }
  const enter = (event: PointerEvent): void => {
    if (!active || !pointerRests(event) || (event.currentTarget === root && !hooks.readOpen())) return
    if (event.currentTarget !== root) dismissPointerTooltip(ownerDocument, member)
    hovered = true; cancelPending(); if (!hooks.readOpen()) request(true, 'pointer', event)
  }
  const left = (event: Event): void => { if (!focused && hooks.readOpen()) request(false, 'pointer', event) }
  const leave = (event: PointerEvent): void => {
    if (!active || !pointerRests(event)) return
    hovered = false
    if (focused || !hooks.readOpen()) cancelPending(); else intent.leave(event, event.currentTarget === root ? trigger : root, left)
  }
  let releaseDescription: (() => void) | undefined
  const disconnect = (): void => {
    if (!active) return; active = false; cancelPending(); syncOpen(false)
    releasePointerTooltip(ownerDocument, member)
    if (group?.current === member) group.current = undefined
    if (openedBy !== undefined) root.removeAttribute('data-replaced')
    trigger?.removeEventListener('click', click)
    trigger?.removeEventListener('focus', focus); trigger?.removeEventListener('blur', blur)
    for (const element of [trigger, root]) { element?.removeEventListener('pointerenter', enter); element?.removeEventListener('pointerleave', leave) }
    releaseDescription?.()
  }
  try {
    if (id !== undefined) root.id = id
    if (trigger !== undefined) {
      releaseDescription = id !== undefined ? connectTooltipDescription(trigger, id) : undefined
      trigger.addEventListener('focus', focus); trigger.addEventListener('blur', blur)
      trigger.addEventListener('click', click)
      for (const element of [trigger, root]) { element.addEventListener('pointerenter', enter); element.addEventListener('pointerleave', leave) }
      const focusedElement = trigger.ownerDocument?.activeElement
      focused = !!focusedElement && (trigger === focusedElement || trigger.contains(focusedElement))
    }
    syncOpen(hooks.readOpen())
  } catch (error) { try { disconnect() } catch { /* Preserve admission failure. */ } throw error }
  return { cancelPending, syncOpen, settled, disconnect }
}
