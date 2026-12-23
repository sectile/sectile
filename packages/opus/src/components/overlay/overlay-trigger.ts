import { computed, defineComponent, h, inject, mergeProps, provide, shallowRef, type Component, type ComponentPublicInstance, type InjectionKey, type Ref } from 'vue'
import { actionFeedback, type ActionSource } from '../headless/action-binding'
import { actionElement, createDOMActionSource } from '../headless/action-source'
import type { OverlayFeedback } from './overlay.controller'

interface OverlayTriggerScope {
  readonly feedback: Readonly<Ref<OverlayFeedback | undefined>>
  readonly anchor: Ref<HTMLElement | undefined>
  /** The pointer left a trigger. */
  left(): void
  currentTrigger(): HTMLElement | undefined
  claimTrigger(): ActionSource | undefined
  defaultTrigger(): ActionSource | undefined
  capture(source: ActionSource, target: HTMLElement): void
  register(source: ActionSource, get: () => HTMLElement | undefined): void
  unregister(source: ActionSource): void
}

const triggerScope: InjectionKey<OverlayTriggerScope> = Symbol('OverlayTriggerScope')

export function provideOverlayTriggerScope(feedback: OverlayTriggerScope['feedback'], left: () => void) {
  let captured: { source: ActionSource; target: HTMLElement } | undefined
  const candidates = new Map<ActionSource, () => HTMLElement | undefined>()
  const anchor = shallowRef<HTMLElement>()
  const count = shallowRef(0)
  const scope: OverlayTriggerScope = {
    feedback,
    anchor,
    left,
    currentTrigger() {
      if (!count.value && !captured) return
      if (captured?.target.isConnected) return captured.target
      for (const read of candidates.values()) {
        const target = read()
        if (target?.isConnected) return target
      }
      return undefined
    },
    claimTrigger() {
      const source = captured?.source
      captured = undefined
      return source
    },
    defaultTrigger() {
      for (const [source, read] of candidates) if (read()?.isConnected) return source
      return undefined
    },
    capture(source, target) { captured = { source, target } },
    register(source, read) {
      candidates.set(source, read)
      count.value = candidates.size
    },
    unregister(source) {
      candidates.delete(source)
      count.value = candidates.size
      if (captured?.source === source) captured = undefined
    },
  }
  provide(triggerScope, scope)
  return scope
}

export function withOverlayTrigger(part: Component, feedbackCapable = false) {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const scope = inject(triggerScope, undefined)
      let target: HTMLElement | undefined
      const source = createDOMActionSource({
        focusTarget: () => target,
        feedbackTarget: () => feedbackCapable || target?.hasAttribute('data-loading') ? target : undefined,
      })
      const feedback = computed(() => Boolean(
        scope?.feedback.value?.status === 'pending' && scope.feedback.value.source === source,
      ))
      if (scope) provide(actionFeedback, feedback)

      function element(instance: Element | ComponentPublicInstance | null) {
        target = actionElement(instance)
        if (target) scope?.register(source, () => target)
        else scope?.unregister(source)
      }

      function capture(element: EventTarget | null) {
        const current = actionElement(element as Element | null)
        if (!current) return
        target = current
        scope?.capture(source, current)
      }

      return () => h(part, scope ? mergeProps(attrs, {
        ref: element,
        onClickCapture(event: MouseEvent) {
          capture(event.currentTarget)
        },
        onPointerleave: scope.left,
      }) : attrs, slots)
    },
  })
}

export function withOverlayAnchor(part: Component) {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const scope = inject(triggerScope, undefined)
      function element(instance: Element | ComponentPublicInstance | null) {
        if (scope) scope.anchor.value = actionElement(instance)
      }
      return () => h(part, scope ? { ...attrs, ref: element } : attrs, slots)
    },
  })
}
