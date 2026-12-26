/**
 * Carries out `whenAnchorHidden` for one overlay: hides its layer with the surfaces opened from it, or asks to close.
 * Nothing here runs while the anchor is in view.
 */
import { isLayerHidden } from '@sectile/core/layer-stack'
import type { AnchorElement } from '../../position.js'
import { acquireIsolation, type IsolationLease } from '../modal/isolation.js'
import { acquireConcealment, type ConcealmentLease } from '../position/concealment.js'
import type { AnchorVisibility } from '../position/anchor-measurement.js'
import type { AnchorFocus, CreateAnchorFocus } from './anchor-focus.js'
import { resolveAnchorVisibility, type AnchorHiddenPolicy, type AnchorVisibilityState } from './anchor-visibility.js'
import type { OverlayPlacementHost } from './capability.contracts.js'

/** On every surface this hides, for styles to fade it. */
const CONCEALED = 'data-anchor-concealed'

export interface AnchorHidingOptions {
  readonly anchor: () => AnchorElement | undefined
  /** Where focus held by a pointer goes while the overlay is hidden. */
  readonly fallback: () => AnchorElement | undefined
  readonly policy: () => AnchorHiddenPolicy
  /** Measures again; the answer arrives through `visibility`. */
  readonly remeasure: () => void
  readonly focus?: CreateAnchorFocus | undefined
}

export interface AnchorHiding {
  visibility(value: AnchorVisibility): void
  /** Shows a hidden overlay and forgets what was seen, as for a close or a released placement. */
  reset(): void
}

export function createAnchorHiding(host: OverlayPlacementHost, options: AnchorHidingOptions): AnchorHiding {
  const { surface, layers, layerID } = host
  let state: AnchorVisibilityState | undefined
  let last: AnchorVisibility = 'visible'
  let leases = new Map<HTMLElement, readonly [IsolationLease, ConcealmentLease]>()
  let stopWatching: (() => void) | undefined

  const surfaces = (): readonly HTMLElement[] => [surface, ...layers.getDescendantElements(layerID)]
  const focus: AnchorFocus | undefined = options.focus?.({ surfaces, fallback: options.fallback })

  const conceal = (): void => {
    for (const element of surfaces()) {
      if (leases.has(element)) continue
      const pair = [acquireIsolation(element), acquireConcealment(element)] as const
      // Written before the concealment, so a transition declared on the mark also covers `visibility`.
      element.setAttribute(CONCEALED, '')
      for (const lease of pair) lease.set(true)
      leases.set(element, pair)
    }
  }
  const reveal = (): void => {
    const held = leases
    leases = new Map()
    for (const [element, pair] of held) {
      element.removeAttribute(CONCEALED)
      for (const lease of pair) lease.release()
    }
  }
  const show = (): void => {
    reveal()
    host.setHidden(false)
    focus?.restore()
  }

  const modalDescendant = (): boolean => {
    const owners = new Set([layerID])
    // Parents precede their children in the stack.
    return layers.getStack().layers.some((layer) => {
      if (layer.parentID === null || !owners.has(layer.parentID)) return false
      owners.add(layer.id)
      return layer.mode === 'modal'
    })
  }

  const evaluate = (): void => {
    const anchor = options.anchor()
    if (anchor === undefined) return
    const stack = layers.getStack()
    const own = stack.layers.find((layer) => layer.id === layerID)
    if (own === undefined) return
    // Under a hidden ancestor this anchor inherits the hiding; it is judged again when the ancestor returns.
    if (own.parentID !== null && isLayerHidden(stack, own.parentID)) return
    const seen = last === 'visible'
    const decision = resolveAnchorVisibility(state, {
      anchor, visibility: last, policy: options.policy(),
      blockers: seen ? { focus: false, modal: false, modalDescendant: false }
        : { focus: focus?.blocks() === true, modal: own.mode === 'modal', modalDescendant: modalDescendant() },
    })
    state = decision.state
    if (decision.action === 'hide') {
      focus?.handOff()
      host.setHidden(true)
      conceal()
    } else if (decision.action === 'show') show()
    else if (decision.action === 'request-close') host.requestClose('anchor-hidden')
    // A surface that opened under a hidden one is hidden with it.
    else if (state.hidden) conceal()
  }

  // Focus and layers decide the blockers, and neither moves the anchor, so the engine would not report again.
  const watch = (needed: boolean): void => {
    if (needed === (stopWatching !== undefined)) return
    if (!needed) {
      stopWatching!()
      stopWatching = undefined
      return
    }
    const document = surface.ownerDocument
    const again = (): void => { options.remeasure() }
    const layersChanged = (): void => {
      // A modal opening from a hidden overlay has to find it shown before it takes focus.
      if (state?.hidden === true) evaluate()
      again()
    }
    for (const type of ['focusin', 'focusout']) document.addEventListener(type, again, true)
    const stopLayers = layers.observeLayers(layersChanged)
    stopWatching = () => {
      for (const type of ['focusin', 'focusout']) document.removeEventListener(type, again, true)
      stopLayers()
    }
  }

  return {
    visibility(value) {
      last = value
      evaluate()
      watch(value !== 'visible' && options.policy() !== 'keep' && state !== undefined)
    },
    reset() {
      watch(false)
      last = 'visible'
      const hidden = state?.hidden === true
      state = undefined
      if (hidden) show()
    },
  }
}
