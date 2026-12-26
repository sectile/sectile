<script lang="ts">
const stacks = new WeakMap<HTMLElement, { element: HTMLElement; count: number }>()

function acquire(parent: HTMLElement, nested: boolean) {
  let stack = stacks.get(parent)
  if (!stack) {
    const element = parent.ownerDocument.createElement('div')
    element.className = 'opus-overlay-feedback-stack'
    if (nested) element.dataset['nested'] = ''
    parent.append(element)
    stack = { element, count: 0 }
    stacks.set(parent, stack)
  }
  stack.count++
  const current = stack
  return {
    element: current.element,
    release() {
      current.count--
      queueMicrotask(() => {
        if (current.count !== 0) return
        current.element.remove()
        if (stacks.get(parent) === current) stacks.delete(parent)
      })
    },
  }
}
</script>

<script setup lang="ts">
import { HostPortal, useHostActive, useHostLayerParent, useHostPortalTarget } from '@sectile/vue/host-provider'
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { captureFocus } from '../../utils/focus-restoration'
import { actionSourceElement } from '../headless/action-source'
import UIButton from '../button/UIButton.vue'
import UISpinner from '../progress/UISpinner.vue'
import { useMessages } from '../shared/opus.messages'
import type { OverlayFeedback, OverlayFeedbackState, OverlayMessages } from './overlay.controller'
import { overlayMessages } from './overlay.messages'

const props = defineProps<{ state?: OverlayFeedback; messages: OverlayMessages }>()
defineSlots<{ default?(state: OverlayFeedbackState): unknown }>()
// The controller's own `messages` prop keeps precedence over the built-in text.
const text = useMessages('overlay', overlayMessages)

const hostActive = useHostActive()
const hostLayer = useHostLayerParent()
const hostPortalTarget = useHostPortalTarget()
const stack = shallowRef<HTMLElement>()
const mounted = ref(false)
const available = ref(false)
const targetVisible = ref(false)
const delayed = ref(false)
let previousFocus: HTMLElement | undefined

const owner = computed(() => {
  if (!mounted.value) return
  if (hostLayer?.element.value) return hostLayer.element.value
  const target = hostPortalTarget.value
  return (typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target) ?? document.body
})

watch(owner, (parent, _, onCleanup) => {
  if (!parent) return
  const host = acquire(parent, parent === hostLayer?.element.value)
  stack.value = host.element
  onCleanup(() => {
    stack.value = undefined
    host.release()
  })
}, { flush: 'post' })

function visible<Target extends Element>(element: Target | undefined): element is Target {
  return Boolean(element?.isConnected && element.getClientRects().length && !element.closest('[inert], [hidden]')
    && element.ownerDocument.defaultView?.getComputedStyle(element).visibility === 'visible')
}

function showsFeedback(element: Element | undefined) {
  if (!visible(element)) return false
  if (element.checkVisibility) return element.checkVisibility({ opacityProperty: true })
  const view = element.ownerDocument.defaultView
  for (let target: Element | null = element; target; target = target.parentElement) {
    if (view?.getComputedStyle(target).opacity === '0') return false
  }
  return true
}

watch(() => props.state, (state, previous) => {
  const document = owner.value?.ownerDocument
  if (!document || state?.status !== 'pending') return
  const active = document.activeElement
  const insideFeedback = stack.value?.contains(active)
  if (previous?.status === 'failed' && insideFeedback) return
  previousFocus = active instanceof HTMLElement && active !== document.body && !insideFeedback ? active : undefined
}, { flush: 'sync' })

watch([owner, hostActive, () => props.state], ([parent, active, state], _, onCleanup) => {
  delayed.value = false
  if (!parent || !active) {
    available.value = false
    return
  }
  function update() {
    const modal = [...parent!.ownerDocument.querySelectorAll<HTMLElement>('[aria-modal="true"][data-state="open"]:not([hidden])')]
      .filter(visible).at(-1)
    available.value = !parent!.closest('[inert], [hidden]') && (!modal || modal.contains(parent!))
    targetVisible.value = showsFeedback(actionSourceElement(state?.source, 'feedbackTarget'))
  }
  update()
  if (!state) return
  const observer = new MutationObserver(update)
  const { ownerDocument } = parent
  observer.observe(ownerDocument.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['inert', 'hidden', 'class', 'style', 'aria-busy', 'data-state'] })
  function updateAfterVisualChange(event: Event) {
    const target = actionSourceElement(state?.source, 'feedbackTarget')
    if (target && event.target instanceof Element && event.target.contains(target)) update()
  }
  ownerDocument.addEventListener('transitionend', updateAfterVisualChange, true)
  ownerDocument.addEventListener('animationend', updateAfterVisualChange, true)
  const delay = state.status === 'pending' ? 200 - (Date.now() - state.startedAt) : 0
  const timer = delay > 0 ? setTimeout(() => { update(); delayed.value = true }, delay) : undefined
  if (!timer) delayed.value = true
  onCleanup(() => {
    observer.disconnect()
    clearTimeout(timer)
    ownerDocument.removeEventListener('transitionend', updateAfterVisualChange, true)
    ownerDocument.removeEventListener('animationend', updateAfterVisualChange, true)
  })
}, { flush: 'post' })

onMounted(() => { mounted.value = true })

const announce = computed(() => available.value ? props.state?.message : undefined)
const shown = computed(() => available.value && props.state && (props.state.status === 'failed' || (delayed.value && !targetVisible.value))
  ? props.state : undefined)

function activate(handler: (() => void) | undefined, state: OverlayFeedback) {
  const focus = captureFocus(stack.value)
  handler?.()
  if (focus && focus.element instanceof HTMLElement) void nextTick(() => {
    if (focus.element.isConnected || focus.status === 'moved') return
    const candidate = [actionSourceElement(state.source, 'focusTarget'), previousFocus, hostLayer?.element.value]
      .find(element => visible(element) && !element?.matches(":disabled, [aria-disabled='true']"))
    candidate?.focus({ preventScroll: true })
  })
}

const feedback = computed<OverlayFeedbackState | undefined>(() => {
  const state = shown.value
  if (!state) return
  return {
    status: state.status,
    message: state.message,
    ...(state.cancel ? { cancel: () => activate(state.cancel, state) } : {}),
    ...(state.retry ? { retry: () => activate(state.retry, state) } : {}),
  }
})
</script>

<template>
  <HostPortal v-if="stack" :to="stack">
    <span class="opus-overlay-feedback-announcement" role="status" aria-atomic="true">{{ announce }}</span>
    <slot v-if="feedback && $slots['default']" v-bind="feedback" />
    <div v-else-if="feedback" class="opus-overlay-feedback">
      <UISpinner v-if="feedback.status === 'pending'" aria-hidden="true" />
      <span aria-hidden="true">{{ feedback.message }}</span>
      <UIButton v-if="feedback.cancel" variant="ghost" size="sm" @click="feedback.cancel">
        {{ messages.cancel ?? text.cancel }}
      </UIButton>
      <UIButton v-if="feedback.retry" variant="outline" size="sm" @click="feedback.retry">
        {{ messages.retry ?? text.retry }}
      </UIButton>
    </div>
  </HostPortal>
</template>

<style>
.opus-overlay-feedback-stack {
  position: fixed;
  inset-block-end: max(var(--opus-space-md), env(safe-area-inset-bottom));
  /* The safe area of the side the end falls on: the other one is negative. */
  inset-inline-end: max(var(--opus-space-md), env(safe-area-inset-right) * var(--opus-direction), env(safe-area-inset-left) * -1 * var(--opus-direction));
  z-index: calc(var(--opus-layer-floating) + 4);
  display: grid;
  justify-items: end;
  gap: var(--opus-space-xs);
  max-inline-size: calc(100% - 2 * var(--opus-space-md));
  pointer-events: none;
}

.opus-overlay-feedback-stack[data-nested] {
  position: absolute;
}

.opus-overlay-feedback-stack > :not(.opus-overlay-feedback-announcement) { pointer-events: auto; }

.opus-overlay-feedback {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
  padding: var(--opus-space-xs) var(--opus-space-sm);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface);
  color: var(--opus-color-text);
  box-shadow: var(--opus-shadow-elevated);
}

.opus-overlay-feedback-announcement {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  margin: -1px;
  clip-path: inset(50%);
  overflow: hidden;
  white-space: nowrap;
}
</style>
