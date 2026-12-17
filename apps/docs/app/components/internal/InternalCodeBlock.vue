<script setup lang="ts">
import { CopiedIcon, CopyIcon } from '@sectile/opus'
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import { codeLanguages } from '~/data/code-languages'
import { codeLanguageOf, type CodeLanguage } from '~/utils/syntax-highlighting'
import { prepareInternalCodeHighlight, rememberInternalCodeHighlight, type InternalCodeHighlight } from '~/utils/internal-code-highlight'
import { trimTrailingCodeLines } from '~/utils/code-line-normalization'

const props = defineProps<{
  code?: string
  source?: string | (() => Promise<string | undefined>)
  prepared?: InternalCodeHighlight
  language?: CodeLanguage
  label?: string
  filename?: string
  gutter?: boolean
  resizable?: boolean
  compact?: boolean
}>()
const content = useTemplateRef<HTMLDivElement>('content')
const codeBody = useTemplateRef<HTMLDivElement>('codeBody')
const getSource = () => content.value?.querySelector('pre code')?.textContent
const contentId = useId()
const heightStep = 24
const measuredHeight = ref(0)
const maxHeight = ref(0)
const resizeMinHeight = 160
const minHeight = computed(() => Math.min(resizeMinHeight, maxHeight.value))
const minBlockSize = computed(() => `${minHeight.value}px`)
const resizedHeight = ref<number>()
const currentHeight = computed(() => clampHeight(resizedHeight.value ?? measuredHeight.value))
let drag: { pointerId: number; y: number; height: number } | undefined

function toggleFold(event: MouseEvent) {
  if (!(event.target instanceof Element)) return
  const control = event.target.closest('.internal-code-fold, .internal-code-fold-marker')
  const line = control?.closest('.line')
  const code = line?.parentElement
  const button = line?.querySelector<HTMLButtonElement>('.internal-code-fold')
  const marker = line?.querySelector<HTMLButtonElement>('.internal-code-fold-marker')
  if (!button || !marker || !code) return

  const expand = button.getAttribute('aria-expanded') === 'false'
  const { foldStart, foldEnd } = button.dataset
  button.setAttribute('aria-expanded', String(expand))
  button.setAttribute('aria-label', `${foldStart}–${foldEnd}행 ${expand ? '접기' : '펼치기'}`)
  if (control === marker) button.focus({ preventScroll: true })
  marker.hidden = expand

  // A nested fold keeps its own state while its parent is collapsed.
  let hiddenThrough = 0
  for (const [index, row] of Array.from(code.children).entries()) {
    if (!(row instanceof HTMLElement)) continue
    row.hidden = index + 1 <= hiddenThrough
    const fold = row.querySelector<HTMLButtonElement>(".internal-code-fold[aria-expanded='false']")
    if (fold) hiddenThrough = Math.max(hiddenThrough, Number(fold.dataset.foldEnd))
  }
}

watch([content, codeBody, () => props.resizable], ([element, body, resizable], _, onCleanup) => {
  if (!element || !body || !resizable) {
    maxHeight.value = 0
    measuredHeight.value = 0
    return
  }
  const measure = () => {
    const scrollbarHeight = element.offsetHeight - element.clientHeight
    maxHeight.value = Math.ceil(body.getBoundingClientRect().height + scrollbarHeight)
    measuredHeight.value = Math.round(element.getBoundingClientRect().height)
  }
  const observer = new ResizeObserver(measure)
  measure()
  observer.observe(element)
  observer.observe(body)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })

watch(() => props.filename, () => content.value?.scrollTo(0, 0), { flush: 'post' })

function clampHeight(height: number) {
  return Math.max(minHeight.value, Math.min(maxHeight.value, Math.round(height)))
}

function setHeight(height: number) {
  resizedHeight.value = clampHeight(height)
}

function startResize(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return
  drag = { pointerId: event.pointerId, y: event.clientY, height: measuredHeight.value }
  event.currentTarget.setPointerCapture(event.pointerId)
}

function moveResize(event: PointerEvent) {
  if (drag?.pointerId === event.pointerId) setHeight(drag.height + event.clientY - drag.y)
}

function stopResize(event: PointerEvent) {
  if (drag?.pointerId === event.pointerId) drag = undefined
}

function resizeWithKeyboard(event: KeyboardEvent) {
  const current = currentHeight.value
  switch (event.key) {
    case 'ArrowUp': setHeight(current - heightStep); break
    case 'ArrowDown': setHeight(current + heightStep); break
    case 'Home': setHeight(minHeight.value); break
    case 'End': setHeight(maxHeight.value); break
    default: return
  }
  event.preventDefault()
}

const requestedCode = computed(() => props.code ?? props.prepared?.code)
const requestedLanguage = computed(() => props.language ?? props.prepared?.language
  ?? (props.filename === undefined ? undefined : codeLanguageOf(props.filename)))
const readyHighlight = computed(() => {
  const highlight = props.prepared
  return highlight?.code === requestedCode.value && highlight?.language === requestedLanguage.value
    && highlight?.gutter === props.gutter ? highlight : undefined
})
const needsInitialLoad = !readyHighlight.value && (requestedCode.value !== undefined || typeof props.source === 'function')
// Component IDs repeat across pages during prerendering.
const highlightKey = `internal-code:${useRoute().path}:${useId()}`
const highlightData = useAsyncData(
  highlightKey,
  async () => {
    const { source, gutter } = props
    const code = requestedCode.value
    if (code !== undefined) {
      const language = requestedLanguage.value
      if (language === undefined) throw new Error(`Cannot tell the language of a code block${props.filename ? ` named ${props.filename}` : ''}: pass language or a file name with a known extension`)
      const highlight = readyHighlight.value ?? await prepareInternalCodeHighlight(code, language, gutter)
      return { html: undefined, highlight }
    }
    return { html: typeof source === 'function' ? await source() : source, highlight: undefined }
  },
  {
    immediate: needsInitialLoad,
    default: () => ({ html: undefined, highlight: readyHighlight.value }),
    deep: false,
    watch: [
      () => readyHighlight.value ? undefined : requestedCode.value,
      () => readyHighlight.value ? undefined : requestedLanguage.value,
      () => props.source,
      () => props.gutter,
    ],
  },
)
if (needsInitialLoad) await highlightData
const { data: highlighted, status: highlightStatus, refresh } = highlightData

// Initial SSR highlights also belong to the browser's source cache after hydration.
if (import.meta.client && highlighted.value?.highlight) rememberInternalCodeHighlight(highlighted.value.highlight)

// Keep the displayed revision until an update commits and copy that same revision.
const displayedHighlight = computed(() => readyHighlight.value ?? highlighted.value?.highlight)
const renderedHTML = computed(() => {
  if (requestedCode.value !== undefined) return displayedHighlight.value?.html
  return typeof props.source === 'string' ? props.source : highlighted.value?.html
})
const displayedCode = computed(() => requestedCode.value === undefined ? undefined : displayedHighlight.value?.code ?? requestedCode.value)
// Highlighted markup passed as `source` comes from Vue examples, so its label is Vue's.
const displayedLanguage = computed(() => codeLanguages[
  (displayedCode.value === undefined ? requestedLanguage.value : displayedHighlight.value?.language ?? requestedLanguage.value) ?? 'vue'
])
const copySource = computed(() => displayedCode.value ?? getSource)
// Before the first measurement, on the server and through hydration, the body height follows from its line count and
// the rows the styles below give it: 1.65 × 13px, at least 24px beside fold controls, inside 4px of block padding with a
// gutter and 12px without. The resize bar then renders with the page instead of appearing after hydration.
const estimatedHeight = computed(() => {
  const html = renderedHTML.value
  if (!html) return 0
  const lines = html.split('<span class="line"').length - 1
  const row = html.includes('class="internal-code-fold"') ? Math.max(13 * 1.65, 24) : 13 * 1.65
  return lines * row + (html.includes('class="internal-code-gutter') ? 8 : 24)
})
const showResize = computed(() => props.resizable === true
  && (maxHeight.value > 0 ? maxHeight.value > minHeight.value : estimatedHeight.value > resizeMinHeight))
const compact = computed(() => !props.filename && !props.resizable && displayedCode.value !== undefined
  && (props.compact || !/[\r\n]/.test(trimTrailingCodeLines(displayedCode.value))))
</script>

<template>
  <div class="internal-code-block" :class="{ 'internal-code-block--compact': compact }">
    <div class="internal-code-block__header">
      <div v-if="!compact" class="internal-code-block__metadata">
        <span class="internal-code-block__language-icon" :role="filename ? 'img' : undefined"
          :aria-label="filename ? displayedLanguage.name : undefined"
          :title="filename ? displayedLanguage.name : undefined">
          <component :is="displayedLanguage.icon" :size="16" aria-hidden="true" />
        </span>
        <code v-if="filename" class="internal-code-block__filename">{{ filename }}</code>
        <span v-else>{{ displayedLanguage.name }}</span>
      </div>
      <div v-if="renderedHTML || requestedCode !== undefined" class="internal-code-block__actions">
        <UICopyToClipboard :value="copySource" v-slot="{ action, status, copied }">
          <span class="internal-code-block__copy-status" role="status">{{ copied ? "복사됨" : status === "failed" ? "복사 실패" : "" }}</span>
          <UIIconButton
            class="internal-code-block__copy-button"
            :label="filename ? `${filename} 코드 복사` : '코드 복사'"
            :title="filename ? `${filename} 코드 복사` : '코드 복사'"
            :icon="copied ? CopiedIcon : CopyIcon"
            size="sm"
            variant="ghost"
            :action="action"
          />
        </UICopyToClipboard>
      </div>
    </div>
    <div
      :id="resizable ? contentId : undefined"
      ref="content"
      class="internal-code-block__content opus-scrollbar"
      :class="{ 'internal-code-block__content--resizable': resizable }"
      :role="label || filename ? 'region' : undefined"
      :aria-label="label ?? filename"
      :aria-busy="highlightStatus === 'pending' ? true : undefined"
      :style="resizable && maxHeight > 0 && resizedHeight !== undefined
        ? { blockSize: `${currentHeight}px`, maxBlockSize: `${maxHeight}px` } : undefined"
      @click="toggleFold"
    >
      <div v-if="renderedHTML" :key="filename" ref="codeBody" v-html="renderedHTML" />
      <div v-else-if="highlightStatus !== 'pending'" class="internal-code-block__error">
        <span role="status">코드를 불러오지 못했습니다.</span>
        <UIButton size="sm" variant="outline" @click="refresh()">다시 시도</UIButton>
      </div>
    </div>
    <div v-if="showResize" class="internal-code-block__resize" role="separator" tabindex="0"
      aria-orientation="horizontal" aria-label="코드 블록 높이 조절" :aria-controls="contentId"
      :aria-valuemin="maxHeight > 0 ? minHeight : undefined" :aria-valuemax="maxHeight || undefined"
      :aria-valuenow="maxHeight > 0 ? currentHeight : undefined"
      @pointerdown="startResize" @pointermove="moveResize" @lostpointercapture="stopResize"
      @keydown="resizeWithKeyboard" />
  </div>
</template>

<style scoped>
.internal-code-block {
  min-inline-size: 0;
  min-block-size: calc(var(--opus-control-height-sm) + 2 * var(--opus-space-xs));
  align-content: center;
  overflow: clip;
  background: var(--internal-code-surface);
}

.internal-code-block__header {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-block-size: 2.75rem;
  padding-inline: var(--opus-space-lg) var(--opus-space-xs);
  border-block-end: 1px solid var(--opus-color-divider);
  background: var(--internal-code-header-surface);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.internal-code-block__metadata,
.internal-code-block__actions {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
}

.internal-code-block__metadata {
  min-inline-size: 0;
}

.internal-code-block__filename {
  min-inline-size: 0;
  font-family: var(--opus-font-mono);
  overflow-wrap: anywhere;
}

.internal-code-block__actions {
  flex: none;
  margin-inline-start: auto;
}

.internal-code-block__language-icon {
  display: inline-grid;
  flex: none;
}

.internal-code-block__copy-button {
  flex: none;
}

.internal-code-block__copy-status:empty { position: absolute; }

.internal-code-block--compact {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
}

.internal-code-block--compact > .internal-code-block__header { display: contents; }

.internal-code-block--compact > .internal-code-block__content { grid-area: 1 / 1; }

.internal-code-block--compact .internal-code-block__actions {
  grid-area: 1 / 2;
  padding-inline-end: var(--opus-space-xs);
}

@media (hover: hover) {
  .internal-code-block__copy-button {
    transition: opacity var(--opus-motion-fast) var(--opus-ease-out);
  }

  .internal-code-block:not(:hover) .internal-code-block__copy-button:not(:focus-visible) {
    opacity: 0;
    pointer-events: none;
  }
}

.internal-code-block__content {
  max-block-size: var(--internal-code-max-block-size, 20rem);
  isolation: isolate;
  overflow: auto;
  scroll-padding-block: var(--opus-space-xs);
}

.internal-code-block__content--resizable {
  min-block-size: v-bind(minBlockSize);
}

.internal-code-block__resize {
  display: grid;
  min-block-size: 24px;
  place-items: center;
  box-sizing: border-box;
  border-block-start: 1px solid var(--opus-color-divider);
  background: var(--internal-code-header-surface);
  cursor: ns-resize;
  touch-action: none;
  user-select: none;
}

.internal-code-block__resize::before {
  inline-size: var(--opus-space-2xl);
  block-size: var(--opus-space-xs);
  border-radius: var(--opus-radius-full);
  background: var(--opus-color-border-strong);
  content: "";
}

.internal-code-block__resize:hover {
  background: var(--opus-color-surface-hover);
}

.internal-code-block__resize:focus-visible {
  outline: none;
}

.internal-code-block__resize:focus-visible::before {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-space-2xs);
}

.internal-code-block__error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
  padding: var(--opus-space-sm) var(--opus-space-lg);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.internal-code-block :deep(pre) {
  box-sizing: border-box;
  margin: 0;
  padding: var(--opus-space-md) var(--opus-space-lg);
  color: var(--opus-color-text);
  font: var(--opus-font-size-metadata)/1.65 var(--opus-font-mono);
}

.internal-code-block :deep(pre.shiki) {
  --internal-code-fold-width: 24px;
  --internal-code-gutter-width: calc(var(--internal-code-line-width, 1ch) + var(--internal-code-fold-width) + var(--opus-space-sm) + var(--opus-space-xs));

  display: grid;
  grid-template-columns: minmax(max-content, 1fr);
  padding: 0;
}

.internal-code-block :deep(pre.shiki:not(:has(.internal-code-fold))) {
  --internal-code-fold-width: 0px;
}

.internal-code-block :deep(pre.shiki:has(.internal-code-fold)) {
  line-height: max(1.65em, 24px);
}

.internal-code-block :deep(pre.shiki > code) {
  grid-area: 1 / 1;
  display: block;
  padding-block: var(--opus-space-md);
  padding-inline-end: var(--opus-space-lg);
  white-space: normal;
}

.internal-code-block :deep(pre.shiki:has(.internal-code-gutter) > code) {
  padding-block: var(--opus-space-xs);
}

.internal-code-block :deep(pre.shiki:has(.internal-code-gutter)::before) {
  grid-area: 1 / 1;
  justify-self: start;
  position: sticky;
  z-index: 1;
  inset-inline-start: 0;
  inline-size: var(--internal-code-gutter-width);
  background: var(--internal-code-gutter-surface);
  content: "";
}

.internal-code-block :deep(pre.shiki:not(:has(.internal-code-gutter)) > code) {
  padding-inline-start: var(--opus-space-lg);
}

.internal-code-block :deep(pre.shiki > code > .line) {
  display: block;
  min-block-size: 1lh;
  white-space: pre;
}

.internal-code-block :deep(pre.shiki > code > .line[hidden]) {
  display: none;
}

.internal-code-block :deep(.internal-code-gutter) {
  position: sticky;
  z-index: 2;
  inset-inline-start: 0;
  display: inline-grid;
  box-sizing: border-box;
  grid-template-columns: minmax(0, 1fr) var(--internal-code-fold-width);
  align-items: center;
  inline-size: var(--internal-code-gutter-width);
  block-size: 1lh;
  margin-inline-end: var(--opus-space-sm);
  padding-inline: var(--opus-space-sm) var(--opus-space-xs);
  vertical-align: top;
  color: var(--opus-color-text-muted);
  user-select: none;
}

.internal-code-block :deep(.internal-code-line-number) {
  text-align: end;
  font-variant-numeric: tabular-nums;
}

.internal-code-block :deep(.internal-code-line-number::before) {
  content: attr(data-line-number);
}

.internal-code-block :deep(.internal-code-fold) {
  appearance: none;
  display: grid;
  place-items: center;
  inline-size: 100%;
  block-size: 100%;
  padding: 0;
  border: 0;
  border-radius: var(--opus-radius-sm);
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.internal-code-block :deep(.internal-code-fold::before) {
  inline-size: 0.33rem;
  block-size: 0.33rem;
  border-inline-end: 1.5px solid currentColor;
  border-block-end: 1.5px solid currentColor;
  transform: translateY(-1px) rotate(45deg);
  content: "";
}

.internal-code-block :deep(.internal-code-fold[aria-expanded="false"]::before) {
  transform: rotate(-45deg);
}

.internal-code-block :deep(.internal-code-fold:hover) {
  background: var(--opus-color-surface-hover);
}

.internal-code-block :deep(.internal-code-fold[aria-expanded="false"]),
.internal-code-block :deep(.internal-code-fold-marker) {
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent);
}

.internal-code-block :deep(.internal-code-fold:focus-visible),
.internal-code-block :deep(.internal-code-fold-marker:focus-visible) {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: calc(-1 * var(--opus-focus-ring-width));
}

.internal-code-block :deep(.internal-code-fold-marker) {
  appearance: none;
  margin-inline-start: var(--opus-space-sm);
  padding: 0 var(--opus-space-sm);
  border: 0;
  border-radius: var(--opus-radius-sm);
  font: inherit;
  font-size: 0.875em;
  line-height: 1.4;
  cursor: pointer;
  user-select: none;
}

.internal-code-block :deep(.internal-code-fold-marker::before) {
  content: "… " attr(data-label);
}

.internal-code-block :deep(.internal-code-fold-marker:hover) {
  text-decoration: underline;
}

.internal-code-block :deep(pre:focus-visible) {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: calc(-1 * var(--opus-focus-ring-width));
}
</style>
