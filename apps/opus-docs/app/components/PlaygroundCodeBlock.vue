<script setup lang="ts">
import { UIButton, UICopyToClipboard } from "@connextable/ui";
import { Check, Copy } from "@lucide/vue";
import { ref, useId, useTemplateRef, watch } from "vue";
import type { CodeLanguage } from "~/utils/highlight-example-code";

const props = withDefaults(defineProps<{
  code?: string;
  language?: CodeLanguage;
  label?: string;
  filename?: string;
  resizable?: boolean;
}>(), { language: "vue" });
const content = useTemplateRef<HTMLDivElement>("content");
const getSource = () => content.value?.querySelector("pre code")?.textContent;
const contentId = useId();
const minHeight = 48;
const maxHeight = 960;
const heightStep = 24;
const measuredHeight = ref(minHeight);
const resizedHeight = ref<number>();
let drag: { pointerId: number; y: number; height: number } | undefined;

watch([content, () => props.resizable], ([element, resizable], _, onCleanup) => {
  if (!element || !resizable) return;
  const measure = () => { measuredHeight.value = Math.round(element.getBoundingClientRect().height); };
  const observer = new ResizeObserver(measure);
  measure();
  observer.observe(element);
  onCleanup(() => observer.disconnect());
}, { flush: "post" });

function setHeight(height: number) {
  resizedHeight.value = Math.max(minHeight, Math.min(maxHeight, Math.round(height)));
}

function startResize(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return;
  drag = { pointerId: event.pointerId, y: event.clientY, height: measuredHeight.value };
  event.preventDefault();
  event.currentTarget.focus({ preventScroll: true });
  event.currentTarget.setPointerCapture(event.pointerId);
}

function moveResize(event: PointerEvent) {
  if (drag?.pointerId === event.pointerId) setHeight(drag.height + event.clientY - drag.y);
}

function stopResize(event: PointerEvent) {
  if (drag?.pointerId === event.pointerId) drag = undefined;
}

function resizeWithKeyboard(event: KeyboardEvent) {
  const current = resizedHeight.value ?? measuredHeight.value;
  switch (event.key) {
    case "ArrowUp": setHeight(current - heightStep); break;
    case "ArrowDown": setHeight(current + heightStep); break;
    case "Home": setHeight(minHeight); break;
    case "End": setHeight(maxHeight); break;
    default: return;
  }
  event.preventDefault();
}

const { data: highlighted } = useAsyncData(
  `playground-code:${useId()}`,
  async () => {
    const { code, language } = props;
    if (code === undefined) return { code, language };
    try {
      const { highlightExampleCode } = await import("~/utils/highlight-example-code");
      return { code, language, html: await highlightExampleCode(code, language) };
    } catch {
      return { code, language };
    }
  },
  { immediate: props.code !== undefined, lazy: true, deep: false, watch: [() => props.code, () => props.language] },
);
</script>

<template>
  <div class="playground-code-block">
    <div v-if="filename" class="playground-code-block__filename"><code>{{ filename }}</code></div>
    <div
      :id="resizable ? contentId : undefined"
      ref="content"
      class="playground-code-block__content"
      :class="{ 'playground-code-block__content--resizable ui-scrollbar': resizable }"
      :role="label || filename ? 'region' : undefined"
      :aria-label="label ?? filename"
      :style="resizable && resizedHeight !== undefined ? { blockSize: `${resizedHeight}px`, maxBlockSize: 'none' } : undefined"
    >
      <div v-if="highlighted?.html && highlighted.code === code && highlighted.language === language" v-html="highlighted.html" />
      <pre v-else-if="code !== undefined" tabindex="0"><code>{{ code }}</code></pre>
      <slot v-else />
    </div>
    <div v-if="resizable" class="playground-code-block__resize" role="separator" tabindex="0"
      aria-orientation="horizontal" aria-label="코드 블록 높이 조절" :aria-controls="contentId"
      :aria-valuemin="minHeight" :aria-valuemax="maxHeight" :aria-valuenow="resizedHeight ?? measuredHeight"
      @pointerdown="startResize" @pointermove="moveResize" @lostpointercapture="stopResize"
      @keydown="resizeWithKeyboard" />
    <div class="playground-code-block__actions">
      <UICopyToClipboard :value="code ?? getSource" v-slot="{ status, pending, copied, copy }">
        <span role="status">{{ copied ? "복사됨" : status === "failed" ? "복사 실패" : "" }}</span>
        <UIButton
          class="playground-code-block__copy"
          label="코드 복사"
          title="코드 복사"
          :icon="copied ? Check : Copy"
          size="sm"
          variant="ghost"
          :loading="pending"
          @click="copy()"
        />
      </UICopyToClipboard>
    </div>
  </div>
</template>

<style scoped>
.playground-code-block {
  position: relative;
}

.playground-code-block__filename {
  display: flex;
  align-items: center;
  min-block-size: 2.75rem;
  padding-inline: var(--ui-space-lg) 3.25rem;
  border-block-end: 1px solid var(--ui-color-divider);
  color: var(--ui-color-text-muted);
  font: var(--ui-font-size-metadata)/1.65 var(--ui-font-mono);
  overflow-wrap: anywhere;
}

.playground-code-block__actions {
  position: absolute;
  inset-block-start: var(--ui-space-xs);
  inset-inline-end: var(--ui-space-xs);
  display: flex;
  align-items: center;
  gap: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

.playground-code-block__actions > .playground-code-block__copy[data-variant="ghost"] {
  --ui-button-hover: transparent;
  --ui-button-pressed: transparent;
}

.playground-code-block__content--resizable {
  min-block-size: 48px;
  max-block-size: 20rem;
  overflow: auto;
}

.playground-code-block__resize {
  display: grid;
  min-block-size: 24px;
  place-items: center;
  box-sizing: border-box;
  border-block-start: 1px solid var(--ui-color-divider);
  cursor: ns-resize;
  touch-action: none;
  user-select: none;
}

.playground-code-block__resize::before {
  inline-size: var(--ui-space-2xl);
  block-size: var(--ui-space-xs);
  border-radius: var(--ui-radius-full);
  background: var(--ui-color-border-strong);
  content: "";
}

.playground-code-block__resize:hover,
.playground-code-block__resize:focus-visible {
  background: var(--ui-color-surface-hover);
}

.playground-code-block__resize:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: calc(-1 * var(--ui-focus-ring-width));
}

.playground-code-block :deep(pre) {
  box-sizing: border-box;
  margin: 0;
  padding: 0.875rem var(--ui-space-lg);
  padding-inline-end: 3.25rem;
  color: var(--ui-color-text);
  font: var(--ui-font-size-metadata)/1.65 var(--ui-font-mono);
}

.playground-code-block__content:not(.playground-code-block__content--resizable) :deep(pre) {
  max-block-size: 20rem;
  overflow: auto;
}

.playground-code-block :deep(pre:focus-visible) {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}
</style>
