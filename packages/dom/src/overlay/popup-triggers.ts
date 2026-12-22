import { isEventInside } from '../interact-outside.js'
import { popoverHoverTiming, type PopoverHover } from './popover-hover.js'
import { requestOpenChange, type PopupOpenChangeRequestHandler } from './open-change.js'

export type PopupTriggerMethod = 'pointer' | 'keyboard'

export interface PopupTriggerTarget<Value> {
  readonly value: Value
  readonly element: HTMLElement
}

export interface PopupTriggerGroupOptions<Value> {
  /**
   * A popover opens on click or ArrowDown and marks the active trigger expanded. A tooltip opens on
   * hover after `openDelay` or on visible focus, closes after `closeDelay`, and describes the active trigger.
   */
  readonly kind: 'popover' | 'tooltip'
  readonly openDelay?: number
  readonly closeDelay?: number
  /**
   * Popover only: a resting pointer also opens the popover for its trigger, after `openDelay` or at
   * once while it is open. A hover opening closes after `closeDelay` once the pointer has left
   * every trigger and the content and focus is not inside the content; a click on its trigger
   * keeps it open as a click opening. Hovering does not switch away while focus is inside the content.
   */
  readonly hover?: PopoverHover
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
  register(element: HTMLElement, value: Value): () => void
  /** The popup element whose ID the active trigger references; a tooltip also counts hovering it. */
  setContent(element: HTMLElement | undefined): void
  /** Project the accepted open state onto the triggers. */
  sync(open: boolean): void
  /** The most recent target, retained while the popup closes. */
  getActive(): PopupTriggerTarget<Value> | undefined
  /** Whether an event started inside a registered trigger. */
  contains(event: Event): boolean
  disconnect(): void
}

interface Binding<Value> {
  value: Value
  readonly element: HTMLElement
  readonly listeners: readonly (readonly [string, EventListener])[]
  readonly attributes: ReadonlyMap<string, string | null>
}

function delayValue(value: number | undefined): number {
  const delay = value ?? 0
  if (!Number.isFinite(delay) || delay < 0 || delay > 2_147_483_647) throw new RangeError('Popup trigger delay must be finite milliseconds within the native timer range.')
  return delay
}

function available(element: HTMLElement): boolean {
  return element.isConnected && element.closest('[hidden], [inert]') === null && !element.matches(':disabled, [aria-disabled="true"]')
}

function focusVisible(element: HTMLElement): boolean {
  try { return element.matches(':focus-visible') } catch { return true }
}

function tokens(value: string | null): string[] { return (value ?? '').split(/[\t\n\f\r ]+/u).filter(Boolean) }

export function createPopupTriggerGroup<Value>(options: PopupTriggerGroupOptions<Value>): PopupTriggerGroup<Value> {
  const openDelay = delayValue(options.openDelay), closeDelay = delayValue(options.closeDelay)
  const tooltip = options.kind === 'tooltip'
  if (tooltip && options.hover !== undefined) throw new TypeError('Popup trigger hover applies to a popover group.')
  const hover = options.hover === undefined ? undefined : popoverHoverTiming(options.hover)
  const bindings = new Map<HTMLElement, Binding<Value>>()
  let active: PopupTriggerTarget<Value> | undefined
  let open = false, described: HTMLElement | undefined, describedID: string | undefined
  let content: HTMLElement | undefined, contentHovered = false, focusWithin = false
  let hovered: HTMLElement | undefined, focused: HTMLElement | undefined
  // A hover opening closes when the pointer leaves; the request waits for the accepted open state.
  let byHover = false, hoverRequest = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let connected = true

  const cancel = (): void => { if (timer !== undefined) clearTimeout(timer); timer = undefined }
  const schedule = (action: () => void, delay: number): void => {
    cancel()
    if (delay === 0) action()
    else timer = setTimeout(() => { timer = undefined; if (connected) action() }, delay)
  }
  /** True when the input was used, including by a request that refused it. */
  const activate = (binding: Binding<Value>, method: PopupTriggerMethod, event: Event, fromHover = false): boolean => {
    if (!available(binding.element)) return false
    if (!open) {
      if (!requestOpenChange(options.onOpenChangeRequest, true, { inputMethod: method, event, trigger: binding.element })) return true
      // The handler may have opened the popup or removed this trigger itself.
      if (!connected || open || bindings.get(binding.element) !== binding) return true
    }
    if (open) byHover = fromHover; else hoverRequest = fromHover
    if (active?.element !== binding.element || !Object.is(active.value, binding.value)) {
      active = Object.freeze({ value: binding.value, element: binding.element })
      // Switching targets while open keeps the open state, so project the move here.
      project()
    }
    options.onOpenChange(true, active, method)
    return true
  }
  const hoverClose = (event: Event): void => {
    cancel()
    if (hover !== undefined && open && byHover && hovered === undefined && !contentHovered && !focusWithin) {
      schedule(() => close('pointer', event), hover.closeDelay)
    }
  }
  const close = (method: PopupTriggerMethod, event: Event): void => {
    cancel(); contentHovered = false
    if (!open || !requestOpenChange(options.onOpenChangeRequest, false, { inputMethod: method, reason: 'trigger', event, trigger: active?.element })) return
    if (connected && open) options.onOpenChange(false, active, method)
  }
  const scheduleClose = (event: Event): void => {
    const anchor = active?.element
    if (contentHovered || (anchor !== undefined && (hovered === anchor || focused === anchor))) { cancel(); return }
    schedule(() => close('pointer', event), closeDelay)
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

  const listenersFor = (binding: () => Binding<Value>): (readonly [string, EventListener])[] => {
    if (!tooltip) return [
      ['click', ((event: MouseEvent) => {
        if (event.defaultPrevented) return
        const current = binding()
        if (open && active?.element === current.element && Object.is(active.value, current.value)) {
          // A click on a hover opening settles it as a click opening instead of closing it.
          if (byHover) { byHover = false; cancel() } else close('pointer', event)
        } else activate(current, event.detail === 0 ? 'keyboard' : 'pointer', event)
      }) as EventListener],
      ['keydown', ((event: KeyboardEvent) => {
        if (event.defaultPrevented || event.key !== 'ArrowDown' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
        if (activate(binding(), 'keyboard', event)) event.preventDefault()
      }) as EventListener],
      ...(hover === undefined ? [] : [
        ['pointerenter', ((event: PointerEvent) => {
          const current = binding()
          if (event.pointerType === 'touch' || !available(current.element)) return
          hovered = current.element
          cancel()
          if (focusWithin || (open && active?.element === current.element)) return
          schedule(() => { activate(current, 'pointer', event, true) }, open ? 0 : hover.openDelay)
        }) as EventListener],
        ['pointerleave', ((event: PointerEvent) => {
          if (event.currentTarget !== hovered) return
          hovered = undefined; hoverClose(event)
        }) as EventListener],
      ] as const),
    ]
    return [
      ['pointerenter', ((event: PointerEvent) => {
        const current = binding()
        if (event.pointerType === 'touch' || !available(current.element)) return
        hovered = current.element
        schedule(() => { activate(current, 'pointer', event) }, open ? 0 : openDelay)
      }) as EventListener],
      ['pointerleave', ((event: PointerEvent) => {
        if (event.currentTarget !== hovered) return
        hovered = undefined; scheduleClose(event)
      }) as EventListener],
      ['pointerdown', ((event: Event) => { close('pointer', event) }) as EventListener],
      ['focus', ((event: FocusEvent) => {
        const current = binding()
        // A press focuses without a visible focus; that dismisses rather than opens.
        if (event.currentTarget !== current.element || !focusVisible(current.element)) return
        cancel()
        if (activate(current, 'keyboard', event)) focused = current.element
      }) as EventListener],
      ['blur', ((event: FocusEvent) => {
        if (event.currentTarget !== focused) return
        focused = undefined; scheduleClose(event)
      }) as EventListener],
    ]
  }

  const unregister = (element: HTMLElement, binding: Binding<Value>): void => {
    if (bindings.get(element) !== binding) return
    bindings.delete(element)
    for (const [type, listener] of binding.listeners) element.removeEventListener(type, listener)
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

  const pointer = (listener: (event: Event) => void): EventListener => ((event: PointerEvent) => { if (event.pointerType !== 'touch') listener(event) }) as EventListener
  const contentListeners: readonly (readonly [string, EventListener])[] = tooltip ? [
    ['pointerenter', () => { contentHovered = true; cancel() }],
    ['pointerleave', (event) => { contentHovered = false; scheduleClose(event) }],
  ] : hover === undefined ? [] : [
    ['pointerenter', pointer(() => { contentHovered = true; cancel() })],
    ['pointerleave', pointer((event) => { contentHovered = false; hoverClose(event) })],
    ['focusin', () => { focusWithin = true; if (byHover) cancel() }],
    ['focusout', ((event: FocusEvent) => {
      // Avoid the global Node, which an owner document's realm may not share.
      const related = event.relatedTarget as globalThis.Node | null
      if (related !== null && content?.contains(related) === true) return
      focusWithin = false; hoverClose(event)
    }) as EventListener],
  ]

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
      let binding: Binding<Value> | undefined
      const listeners = listenersFor(() => binding!)
      binding = { value, element, listeners, attributes: new Map(names.map((name) => [name, element.getAttribute(name)])) }
      bindings.set(element, binding)
      if (!tooltip) element.setAttribute('aria-haspopup', 'dialog')
      for (const [type, listener] of listeners) element.addEventListener(type, listener)
      project()
      const owned = binding
      return () => { unregister(element, owned) }
    },
    setContent(element) {
      if (content === element) return
      if (content !== undefined) for (const [type, listener] of contentListeners) content.removeEventListener(type, listener)
      content = connected ? element : undefined; contentHovered = false; focusWithin = false
      if (content !== undefined) for (const [type, listener] of contentListeners) content.addEventListener(type, listener)
      project()
    },
    sync(next) {
      if (!connected) return
      if (next && !open) byHover = hoverRequest
      hoverRequest = false
      open = next
      if (!next) { cancel(); contentHovered = false; byHover = false }
      project()
    },
    getActive: () => active,
    contains(event) {
      for (const element of bindings.keys()) if (isEventInside(event, element)) return true
      return false
    },
    disconnect() {
      if (!connected) return
      connected = false; cancel()
      if (content !== undefined) for (const [type, listener] of contentListeners) content.removeEventListener(type, listener)
      content = undefined
      for (const [element, binding] of [...bindings]) unregister(element, binding)
      clearDescription()
    },
  }
}
