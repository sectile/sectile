<script setup lang="ts">
import { defineComponentHandlers, type MediaGestureInput } from "@connextable/ui";
import { Minus, Plus, RotateCcw } from "@lucide/vue";
import { ref, useTemplateRef } from "vue";
import { purpleFlowers } from "~/data/lightbox-media";

const viewport = useTemplateRef<HTMLElement>("viewport");
const view = ref({ scale: 1.25, x: 0, y: 0 });
const dragging = ref(false);
const maxScale = 3;

function limitScale(scale: number) {
  return Math.min(maxScale, Math.max(1, scale));
}

function setView(scale: number, x: number, y: number) {
  const edge = (scale - 1) / 2;
  view.value = {
    scale,
    x: Math.max(-edge, Math.min(edge, x)),
    y: Math.max(-edge, Math.min(edge, y)),
  };
}

function pan(dx: number, dy: number) {
  const surface = viewport.value;
  if (!surface?.clientWidth || !surface.clientHeight) return;
  const { scale, x, y } = view.value;
  setView(scale, x + dx / surface.clientWidth, y + dy / surface.clientHeight);
}

function zoomBy(change: number) {
  const { scale, x, y } = view.value;
  const next = limitScale(scale + change);
  setView(next, x * next / scale, y * next / scale);
}

function reset() {
  setView(1, 0, 0);
}

function move(input: MediaGestureInput) {
  dragging.value = true;
  if (input.kind === "drag") {
    pan(input.after.x - input.before.x, input.after.y - input.before.y);
    return;
  }

  const bounds = viewport.value?.getBoundingClientRect();
  if (!bounds?.width || !bounds.height) return;

  const [beforeA, beforeB] = input.before;
  const [afterA, afterB] = input.after;
  const beforeDistance = Math.hypot(beforeA.x - beforeB.x, beforeA.y - beforeB.y);
  if (beforeDistance < 1) return;
  const distance = Math.hypot(afterA.x - afterB.x, afterA.y - afterB.y);
  const { scale, x, y } = view.value;
  const next = limitScale(scale * distance / beforeDistance);
  const ratio = next / scale;

  // Keep the image point between the fingers under their moving midpoint.
  const beforeX = ((beforeA.x + beforeB.x) / 2 - bounds.left) / bounds.width - 0.5;
  const beforeY = ((beforeA.y + beforeB.y) / 2 - bounds.top) / bounds.height - 0.5;
  const afterX = ((afterA.x + afterB.x) / 2 - bounds.left) / bounds.width - 0.5;
  const afterY = ((afterA.y + afterB.y) / 2 - bounds.top) / bounds.height - 0.5;
  setView(next, afterX - (beforeX - x) * ratio, afterY - (beforeY - y) * ratio);
}

const gestureHandlers = defineComponentHandlers("MediaGesture", {
  "onMove:gesture": ({ value }) => move(value),
  "onEnd:gesture"() {
    dragging.value = false;
  },
});

const resetHandlers = defineComponentHandlers("Button", { onClick: reset });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <section class="gesture-preview" aria-label="사진 확대와 이동">
      <header class="gesture-preview__header">
        <strong>{{ purpleFlowers.label }}</strong>
        <div class="gesture-preview__controls" role="group" aria-label="확대 배율">
          <UIButton size="sm" variant="ghost" :icon="Minus" label="축소"
            :disabled="view.scale <= 1" @click="zoomBy(-0.25)" />
          <span class="gesture-preview__zoom">{{ Math.round(view.scale * 100) }}%</span>
          <UIButton size="sm" variant="ghost" :icon="Plus" label="확대"
            :disabled="view.scale >= maxScale" @click="zoomBy(0.25)" />
          <UIButton size="sm" variant="ghost" :icon="RotateCcw" :disabled="view.scale === 1" v-bind="resetHandlers">
            화면에 맞추기
          </UIButton>
        </div>
      </header>
      <UIMediaGesture as-child :start="() => true" v-bind="gestureHandlers" v-slot="{ error }">
        <div
          ref="viewport"
          class="gesture-preview__viewport"
          role="group"
          tabindex="0"
          aria-label="방향키로 사진 이동, Home으로 화면에 맞추기"
          :data-pannable="view.scale > 1 || undefined"
          :data-dragging="dragging || undefined"
          @keydown.left.exact.prevent="pan(-32, 0)"
          @keydown.right.exact.prevent="pan(32, 0)"
          @keydown.up.exact.prevent="pan(0, -32)"
          @keydown.down.exact.prevent="pan(0, 32)"
          @keydown.home.exact.prevent="reset"
        >
          <img
            :src="purpleFlowers.src"
            :alt="purpleFlowers.alt"
            width="1280"
            height="960"
            draggable="false"
            :style="{ transform: `translate(${view.x * 100}%, ${view.y * 100}%) scale(${view.scale})` }"
          />
          <p v-if="error" class="gesture-preview__feedback" role="status">
            드래그와 핀치를 사용할 수 없습니다. 위의 버튼과 <kbd>방향키</kbd>로 사진을 조작할 수 있습니다.
          </p>
        </div>
      </UIMediaGesture>
    </section>
  </PlaygroundExample>
</template>

<style scoped>
.gesture-preview {
  inline-size: min(100%, 34rem);
  overflow: hidden;
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface);
}

.gesture-preview__header,
.gesture-preview__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-xs);
}

.gesture-preview__header {
  justify-content: space-between;
  column-gap: var(--ui-space-md);
  padding: var(--ui-space-sm) var(--ui-space-md);
}

.gesture-preview__zoom {
  min-inline-size: 3.25rem;
  text-align: center;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}

.gesture-preview__viewport {
  position: relative;
  display: grid;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  background: var(--ui-color-surface-muted);
  touch-action: none;
}

.gesture-preview__viewport[data-pannable] { cursor: grab; }
.gesture-preview__viewport[data-dragging] { cursor: grabbing; }

.gesture-preview__viewport:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}

.gesture-preview__viewport img {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
  user-select: none;
}

.gesture-preview__feedback {
  position: absolute;
  inset: auto 0 0;
  margin: 0;
  padding: var(--ui-space-sm) var(--ui-space-md);
  background: var(--ui-color-surface);
  font-size: var(--ui-font-size-body-sm);
}
</style>
