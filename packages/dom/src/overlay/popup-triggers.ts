import { isEventInside } from '../interact-outside.js'
import { pointerRests } from '../interaction/gesture.js'
import { holdsFocus } from '../internal/focus-loss.js'
import type { AnchorElement } from '../position.js'
import { focusIsVisible } from './focus.js'
import { claimPointerTooltip, createHoverIntent, createHoverOrigin, dismissPointerTooltip, hoverDelay, releasePointerTooltip, type PointerTooltip } from './hover-intent.js'
import { popoverHoverTiming, type PopoverHover } from './popover-hover.js'
import { requestOpenChange, type PopupOpenChangeRequestHandler } from './open-change.js'

export type PopupTriggerMethod = 'pointer' | 'keyboard'

export interface PopupTriggerTarget<Value> {
  readonly value: Value
  readonly element: AnchorElement
}

export interface PopupTriggerTimingOptions {
  /** Tooltip only: milliseconds that the pointer rests on a trigger before it opens. Defaults to 0. */
  readonly openDelay?: number
  /** Tooltip only: milliseconds before it closes after the pointer and the focus have left. Defaults to 0. */
  readonly closeDelay?: number
  /**
   * Popover only: a resting pointer also opens the popover for its trigger, after `openDelay` or at
   * once while it is open. A hover opening closes after `closeDelay` once the pointer has left
   * every trigger, the content and the path between them and focus is not inside the content; a click on its trigger
   * keeps it open as a click opening. Hovering does not switch away while focus is inside the content.
   */
  readonly hover?: PopoverHover
}

export interface PopupTriggerGroupOptions<Value> extends PopupTriggerTimingOptions {
  /**
   * A popover opens on click or ArrowDown and marks the active trigger expanded. A tooltip opens on
   * hover after `openDelay` or on visible focus, closes after `closeDelay`, and describes the active trigger.
   * Only one tooltip that the pointer opened shows per document, so a group and a single tooltip replace each other.
   */
  readonly kind: 'popover' | 'tooltip'
  /**
   * Called before the group proposes a new open state; cancelling it changes nothing. Moving an open
   * popup to another trigger makes no request.
   */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  /** Proposes an open state; the caller owns it and reports the accepted state through `sync`. */
  readonly onOpenChange: (open: boolean, target: PopupTriggerTarget<Value> | undefined, method: PopupTriggerMethod) => void
}

/** One popup shared by many triggers: activation, trigger ARIA and the active trigger. */
export interface PopupTriggerGroup<Value> {
  /** Bind a trigger for one value; the returned function unbinds it and its ARIA. */
  register(element: AnchorElement, value: Value): () => void
  /** The popup element whose ID the active trigger references; a tooltip also counts hovering it. */
  setContent(element: HTMLElement | undefined): void
  /**
   * Project the accepted open state onto the triggers. A popup that opens without a trigger of its own, as one that the
   * caller opens, belongs to the trigger that was active last, or else to the first one that is available.
   */
  sync(open: boolean): void
  /**
   * Replaces the delays and the hover; omitted ones return to their defaults. An open popup stays open for its trigger,
   * and one that a resting pointer opened counts as opened by a click once the group no longer hovers.
   */
  syncTiming(timing: PopupTriggerTimingOptions): void
  /** The most recent target, retained while the popup closes. */
  getActive(): PopupTriggerTarget<Value> | undefined
  /** Whether an event started inside a registered trigger. */
  contains(event: Event): boolean
  disconnect(): void
}

type Listeners = readonly (readonly [string, EventListener])[]

interface Binding<Value> {
  value: Value
  readonly element: AnchorElement
  listeners: Listeners
  readonly attributes: ReadonlyMap<string, string | null>
}

function replaceListeners(element: Element, previous: Listeners, next: Listeners): Listeners {
  for (const [type, listener] of previous) element.removeEventListener(type, listener)
  for (const [type, listener] of next) element.addEventListener(type, listener)
  return next
}

function available(element: Element): boolean {
  return element.isConnected && element.closest('[hidden], [inert]') === null && !element.matches(':disabled, [aria-disabled="true"]')
}

function tokens(value: string | null): string[] { return (value ?? '').split(/[\t\n\f\r ]+/u).filter(Boolean) }

export function createPopupTriggerGroup<Value>(options: PopupTriggerGroupOptions<Value>): PopupTriggerGroup<Value> {
  const tooltip = options.kind === 'tooltip'
  const timingOf = (timing: PopupTriggerTimingOptions): PopoverHover | undefined => {
    const delays = { openDelay: hoverDelay(timing.openDelay), closeDelay: hoverDelay(timing.closeDelay) }
    if (tooltip && timing.hover !== undefined) throw new TypeError('Popup trigger hover applies to a popover group.')
    return tooltip ? delays : timing.hover && popoverHoverTiming(timing.hover)
  }
  /** Absent for a popover that opens from a press only. */
  let hover = timingOf(options)
  const bindings = new Map<AnchorElement, Binding<Value>>()
  let active: PopupTriggerTarget<Value> | undefined
  let open = false, described: AnchorElement | undefined, describedID: string | undefined
  let content: HTMLElement | undefined, contentHovered = false, focusWithin = false
  let hovered: AnchorElement | undefined, focused: AnchorElement | undefined
  let connected = true
  const intent = createHoverIntent(), { cancel } = intent, origin = createHoverOrigin(intent)
  const schedule = (action: () => void, delay: number): void => {
    if (delay === 0) { cancel(); action() } else intent.after(action, delay)
  }
  let claimed: Document | undefined
  const member: PointerTooltip = {
    dismiss: () => { if (open && origin.opened) close('pointer') },
    // A closed tooltip may still be exiting, so it is marked too; the mark clears on its next open.
    replace: () => {
      if (open && !origin.opened) return
      content?.setAttribute('data-replaced', ''); close('pointer')
    },
  }
  /** An accepted opening or move of the tooltip. */
  const opened = (): void => {
    if (!tooltip) return
    content?.removeAttribute('data-replaced')
    if (!origin.opened) return
    claimed = active?.element.ownerDocument
    claimPointerTooltip(claimed, member)
  }
  /** True when the input was used, including by a request that refused it. */
  const activate = (binding: Binding<Value>, method: PopupTriggerMethod, event: Event, fromHover = false): boolean => {
    if (!available(binding.element)) return false
    if (!open) {
      if (!requestOpenChange(options.onOpenChangeRequest, true, { inputMethod: method, event, trigger: binding.element })) return true
      // The handler may have opened the popup or removed this trigger itself.
      if (!connected || open || bindings.get(binding.element) !== binding) return true
    }
    const moving = open
    origin.ask(fromHover)
    if (active?.element !== binding.element || !Object.is(active.value, binding.value)) {
      active = Object.freeze({ value: binding.value, element: binding.element })
      // Switching targets while open keeps the open state, so project the move here.
      project()
    }
    options.onOpenChange(true, active, method)
    if (moving && open) opened()
    return true
  }
  /** Whether nothing holds the popup open any more: the pointer, a focused trigger, or focus inside a popover. */
  const outside = (): boolean => open && hovered === undefined && !contentHovered
    && (tooltip ? focused === undefined || focused !== active?.element : origin.opened && !focusWithin)
  const closeWhenOutside = (event: Event): void => {
    if (intent.onPath) return
    cancel()
    if (hover !== undefined && outside()) schedule(() => close('pointer', event), hover.closeDelay)
  }
  const leave = (event: Event, destination: Element | undefined): void => {
    if (outside()) { intent.leave(event, destination, closeWhenOutside); return }
    cancel()
    if (hover !== undefined) origin.left(hover.closeDelay)
  }
  const close = (method: PopupTriggerMethod, event?: Event): void => {
    cancel(); contentHovered = false
    if (!open || !requestOpenChange(options.onOpenChangeRequest, false, { inputMethod: method, reason: 'trigger', event, trigger: active?.element })) return
    if (connected && open) options.onOpenChange(false, active, method)
  }

  const project = (): void => {
    for (const binding of bindings.values()) {
      if (tooltip) continue
      const expanded = open && active?.element === binding.element
      binding.element.setAttribute('aria-expanded', String(expanded))
      const id = expanded ? content?.id : undefined
      if (id) binding.element.setAttribute('aria-controls', id); else binding.element.removeAttribute('aria-controls')
    }
    if (!tooltip) return
    const target = open ? active?.element : undefined
    const id = target === undefined ? undefined : content?.id || undefined
    if (described === target && describedID === id) return
    clearDescription()
    if (target === undefined || id === undefined) return
    described = target; describedID = id
    const current = tokens(target.getAttribute('aria-describedby'))
    if (!current.includes(id)) target.setAttribute('aria-describedby', [...current, id].join(' '))
  }
  function clearDescription(): void {
    if (described !== undefined && describedID !== undefined) {
      const remaining = tokens(described.getAttribute('aria-describedby')).filter((token) => token !== describedID)
      if (remaining.length > 0) described.setAttribute('aria-describedby', remaining.join(' ')); else described.removeAttribute('aria-describedby')
    }
    described = undefined; describedID = undefined
  }

  const listenersFor = (binding: Binding<Value>): Listeners => {
    const { element } = binding
    const resting: Listeners = hover === undefined ? [] : [
      ['pointerenter', (event) => {
        if (hover === undefined || !pointerRests(event) || !available(element)) return
        hovered = element
        cancel()
        if (tooltip) dismissPointerTooltip(element.ownerDocument, member)
        if (focusWithin || (open && active?.element === element)) return
        schedule(() => { activate(binding, 'pointer', event, true) }, open ? 0 : hover.openDelay)
      }],
      ['pointerleave', (event) => {
        if (event.currentTarget !== hovered) return
        const destination = active?.element === hovered ? content : undefined
        hovered = undefined; leave(event, destination)
      }],
    ]
    if (!tooltip) return [
      ['click', ((event: MouseEvent) => {
        if (event.defaultPrevented) return
        if (open && active?.element === element && Object.is(active.value, binding.value)) {
          // A click on a hover opening settles it as a click opening instead of closing it.
          if (origin.opened) { origin.ask(false); cancel() } else close('pointer', event)
        } else activate(binding, event.detail === 0 ? 'keyboard' : 'pointer', event)
      }) as EventListener],
      ['keydown', ((event: KeyboardEvent) => {
        if (event.defaultPrevented || event.key !== 'ArrowDown' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
        if (activate(binding, 'keyboard', event)) event.preventDefault()
      }) as EventListener],
      ...resting,
    ]
    return [
      ...resting,
      ['pointerdown', ((event: Event) => { close('pointer', event) }) as EventListener],
      ['focus', ((event: FocusEvent) => {
        // A press focuses without a visible focus; that dismisses rather than opens.
        if (event.currentTarget !== element || !focusIsVisible(element)) return
        cancel()
        if (activate(binding, 'keyboard', event)) focused = element
      }) as EventListener],
      ['blur', ((event: FocusEvent) => {
        if (event.currentTarget !== focused) return
        focused = undefined; closeWhenOutside(event)
      }) as EventListener],
    ]
  }

  const unregister = (element: AnchorElement, binding: Binding<Value>): void => {
    if (bindings.get(element) !== binding) return
    bindings.delete(element)
    binding.listeners = replaceListeners(element, binding.listeners, [])
    if (described === element) clearDescription()
    for (const [name, value] of binding.attributes) if (value === null) element.removeAttribute(name); else element.setAttribute(name, value)
    if (hovered === element) { hovered = undefined; cancel() }
    if (focused === element) focused = undefined
    if (active?.element === element) {
      contentHovered = false; cancel()
      const target = active; active = undefined
      // A removed active trigger takes the popup with it.
      if (open && connected) {
        requestOpenChange(options.onOpenChangeRequest, false, { reason: 'programmatic', trigger: element })
        options.onOpenChange(false, target, 'pointer')
      }
    }
  }

  const adopt = (): void => {
    if (!open || active !== undefined) return
    for (const { value, element } of bindings.values()) {
      if (!available(element)) continue
      active = Object.freeze({ value, element })
      return
    }
  }

  let contentListeners: Listeners = []
  const listenersForContent = (): Listeners => hover === undefined ? [] : [
    ['pointerenter', (event) => { if (pointerRests(event)) { contentHovered = true; cancel() } }],
    ['pointerleave', (event) => { if (pointerRests(event)) { contentHovered = false; leave(event, active?.element) } }],
    ...(tooltip ? [] : [
      ['focusin', () => { focusWithin = true; if (origin.opened) cancel() }],
      ['focusout', ((event: FocusEvent) => {
        // Avoid the global Node, which an owner document's realm may not share.
        const related = event.relatedTarget as globalThis.Node | null
        if (related !== null && content?.contains(related) === true) return
        focusWithin = false; closeWhenOutside(event)
      }) as EventListener],
    ] as const),
  ]
  const releaseContent = (): void => {
    if (content === undefined) return
    contentListeners = replaceListeners(content, contentListeners, [])
    if (tooltip) content.removeAttribute('data-replaced')
  }

  return {
    register(element, value) {
      if (!connected) return () => {}
      const existing = bindings.get(element)
      if (existing !== undefined) {
        existing.value = value
        if (active?.element === element) active = Object.freeze({ value, element })
        return () => { unregister(element, existing) }
      }
      const names = tooltip ? [] : ['aria-haspopup', 'aria-expanded', 'aria-controls']
      const binding: Binding<Value> = { value, element, listeners: [], attributes: new Map(names.map((name) => [name, element.getAttribute(name)])) }
      bindings.set(element, binding)
      if (!tooltip) element.setAttribute('aria-haspopup', 'dialog')
      binding.listeners = replaceListeners(element, [], listenersFor(binding))
      adopt()
      project()
      return () => { unregister(element, binding) }
    },
    setContent(element) {
      if (content === element) return
      releaseContent()
      content = connected ? element : undefined; contentHovered = false; focusWithin = false
      if (content !== undefined) contentListeners = replaceListeners(content, [], listenersForContent())
      project()
    },
    sync(next) {
      if (!connected) return
      const opening = next && !open
      open = next
      origin.accept(next); origin.settle()
      if (!next) { cancel(); contentHovered = false }
      adopt()
      project()
      if (opening) opened()
    },
    syncTiming(timing) {
      const next = timingOf(timing), changes = (next === undefined) !== (hover === undefined)
      if (!connected) return
      hover = next
      if (!changes) return
      cancel(); origin.ask(false)
      hovered = undefined; contentHovered = false
      // Without the listeners nobody told whether the focus is inside.
      focusWithin = next !== undefined && content !== undefined && holdsFocus(content)
      for (const binding of bindings.values()) binding.listeners = replaceListeners(binding.element, binding.listeners, listenersFor(binding))
      if (content !== undefined) contentListeners = replaceListeners(content, contentListeners, listenersForContent())
    },
    getActive: () => active,
    contains(event) {
      for (const element of bindings.keys()) if (isEventInside(event, element)) return true
      return false
    },
    disconnect() {
      if (!connected) return
      connected = false; cancel()
      releasePointerTooltip(claimed, member)
      releaseContent()
      content = undefined
      for (const [element, binding] of [...bindings]) unregister(element, binding)
      clearDescription()
    },
  }
}
