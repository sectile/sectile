import type { AnchorElement } from '@sectile/vue/popover'
import type { ActionSource } from './action-binding'

interface DOMActionTargets {
  focusTarget?: () => AnchorElement | null | undefined
  feedbackTarget?: () => AnchorElement | null | undefined
}

type RenderedInstance = Node | { readonly $el: unknown } | null | undefined

const domTargets = new WeakMap<ActionSource, DOMActionTargets>()

export function createDOMActionSource(targets: DOMActionTargets): ActionSource {
  const source = { id: Symbol() }
  domTargets.set(source, targets)
  return source
}

export function actionSourceElement(source: ActionSource | undefined, kind: keyof DOMActionTargets) {
  const element = source && domTargets.get(source)?.[kind]?.()
  return element?.isConnected ? element : undefined
}

/** What opens an overlay or what it stands at: any element that an application renders, a shape of a drawing too. */
export function anchorElement(instance: RenderedInstance): AnchorElement | undefined {
  const element: unknown = instance && '$el' in instance ? instance.$el : instance
  return typeof Element !== 'undefined' && element instanceof Element ? element as AnchorElement : undefined
}

export function actionElement(instance: RenderedInstance): HTMLElement | undefined {
  const element = anchorElement(instance)
  // On the server there is no element and no class to compare it with.
  return element && element instanceof HTMLElement ? element : undefined
}
