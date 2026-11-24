<script lang="ts">
const stacks = new WeakMap<HTMLElement, { element: HTMLElement; count: number }>();

function acquire(parent: HTMLElement, nested: boolean) {
  let stack = stacks.get(parent);
  if (!stack) {
    const element = parent.ownerDocument.createElement("div");
    element.className = "ui-overlay-feedback-stack";
    if (nested) element.dataset.nested = "";
    parent.append(element);
    stack = { element, count: 0 };
    stacks.set(parent, stack);
  }
  stack.count++;
  const current = stack;
  return {
    element: current.element,
    release() {
      current.count--;
      queueMicrotask(() => {
        if (current.count !== 0) return;
        current.element.remove();
        if (stacks.get(parent) === current) stacks.delete(parent);
      });
    },
  };
}
</script>

<script setup lang="ts">
import { HostPortal, useHostActive, useHostLayerParent, useHostPortalTarget } from "@sectile/vue/host-provider";
import { computed, nextTick, onMounted, ref, shallowRef, watch } from "vue";
import { actionSourceElement } from "../headless/action-source";
import UIButton from "../button/UIButton.vue";
import UISpinner from "../progress/UISpinner.vue";
import type { OverlayFeedback, OverlayFeedbackState, OverlayMessages } from "./useOverlay";

const props = defineProps<{ state?: OverlayFeedback; messages: OverlayMessages }>();
defineSlots<{ default?(state: OverlayFeedbackState): unknown }>();

const hostActive = useHostActive();
const hostLayer = useHostLayerParent();
const hostPortalTarget = useHostPortalTarget();
const stack = shallowRef<HTMLElement>();
const mounted = ref(false);
const available = ref(false);
const targetVisible = ref(false);
const delayed = ref(false);

const owner = computed(() => {
  if (!mounted.value) return;
  if (hostLayer?.element.value) return hostLayer.element.value;
  const target = hostPortalTarget.value;
  return (typeof target === "string" ? document.querySelector<HTMLElement>(target) : target) ?? document.body;
});

watch(owner, (parent, _, onCleanup) => {
  if (!parent) return;
  const host = acquire(parent, parent === hostLayer?.element.value);
  stack.value = host.element;
  onCleanup(() => {
    stack.value = undefined;
    host.release();
  });
}, { flush: "post" });

function visible(element: HTMLElement | undefined) {
  return Boolean(element?.getClientRects().length && !element.closest("[inert], [hidden]")
    && element.ownerDocument.defaultView?.getComputedStyle(element).visibility !== "hidden");
}

watch([owner, hostActive, () => props.state], ([parent, active, state], _, onCleanup) => {
  delayed.value = false;
  if (!parent || !active) {
    available.value = false;
    return;
  }
  function update() {
    const modal = [...parent!.ownerDocument.querySelectorAll<HTMLElement>('[aria-modal="true"][data-state="open"]:not([hidden])')]
      .filter(visible).at(-1);
    available.value = !parent!.closest("[inert], [hidden]") && (!modal || modal.contains(parent!));
    targetVisible.value = visible(actionSourceElement(state?.source, "feedbackTarget"));
  }
  update();
  if (!state) return;
  const observer = new MutationObserver(update);
  observer.observe(parent.ownerDocument.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["inert", "hidden", "class", "style", "aria-busy", "data-state"] });
  const delay = state.status === "pending" ? 200 - (Date.now() - state.startedAt) : 0;
  const timer = delay > 0 ? setTimeout(() => { update(); delayed.value = true; }, delay) : undefined;
  if (!timer) delayed.value = true;
  onCleanup(() => { observer.disconnect(); clearTimeout(timer); });
}, { flush: "post" });

onMounted(() => { mounted.value = true; });

const announce = computed(() => available.value ? props.state?.message : undefined);
const shown = computed(() => available.value && props.state && (props.state.status === "failed" || (delayed.value && !targetVisible.value))
  ? props.state : undefined);

function activate(handler: (() => void) | undefined, event: MouseEvent, state: OverlayFeedback) {
  const active = event.currentTarget as HTMLElement;
  const restore = active === active.ownerDocument.activeElement;
  handler?.();
  if (restore) void nextTick(() => {
    if (active.isConnected || (active.ownerDocument.activeElement !== active.ownerDocument.body
      && active.ownerDocument.activeElement !== active)) return;
    const target = actionSourceElement(state.source, "focusTarget");
    if (visible(target)) target?.focus();
    else if (visible(hostLayer?.element.value)) hostLayer?.element.value?.focus();
  });
}
</script>

<template>
  <HostPortal v-if="stack" :to="stack">
    <span class="ui-overlay-feedback-announcement" role="status" aria-atomic="true">{{ announce }}</span>
    <slot v-if="shown && $slots.default" v-bind="shown" />
    <div v-else-if="shown" class="ui-overlay-feedback">
      <UISpinner v-if="shown.status === 'pending'" />
      <span>{{ shown.message }}</span>
      <UIButton v-if="shown.cancel" variant="ghost" size="sm" @click="activate(shown.cancel, $event, shown)">
        {{ messages.cancel ?? "취소" }}
      </UIButton>
      <UIButton v-if="shown.retry" variant="outline" size="sm" @click="activate(shown.retry, $event, shown)">
        {{ messages.retry ?? "다시 시도" }}
      </UIButton>
    </div>
  </HostPortal>
</template>

<style>
.ui-overlay-feedback-stack {
  position: fixed;
  inset-block-end: max(var(--ui-space-md), env(safe-area-inset-bottom));
  inset-inline-end: max(var(--ui-space-md), env(safe-area-inset-right));
  z-index: calc(var(--ui-layer-floating) + 3);
  display: grid;
  justify-items: end;
  gap: var(--ui-space-xs);
  max-inline-size: calc(100% - 2 * var(--ui-space-md));
  pointer-events: none;
}

.ui-overlay-feedback-stack:dir(rtl) {
  inset-inline-end: max(var(--ui-space-md), env(safe-area-inset-left));
}

.ui-overlay-feedback-stack[data-nested] {
  position: absolute;
}

.ui-overlay-feedback-stack > :not(.ui-overlay-feedback-announcement) { pointer-events: auto; }

.ui-overlay-feedback {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
  box-shadow: var(--ui-shadow-elevated);
}

.ui-overlay-feedback-announcement {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  margin: -1px;
  clip-path: inset(50%);
  overflow: hidden;
  white-space: nowrap;
}
</style>
