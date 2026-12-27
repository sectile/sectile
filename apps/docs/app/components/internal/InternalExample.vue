<script setup lang="ts">
import { defineComponentHandlers, useAsyncAction } from '@sectile/opus'
import { computed, inject, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { internalExampleHeadingKey, internalPrimaryExampleKey } from '~/utils/internal-primary-example'
import { guideThumbnailKey } from '~/utils/guide-thumbnail'
import type { ExampleSource, ExampleSourceFile } from '~/utils/example-source-file'
import InternalCodeBlock from './InternalCodeBlock.vue'
import InternalSourceFiles from './InternalSourceFiles.vue'

const props = withDefaults(defineProps<{
  id?: string
  title?: string
  description?: string
  source?: ExampleSource
  sources?: readonly ExampleSourceFile[]
  wide?: boolean
  inline?: boolean
  previewInlineSize?: string
}>(), { id: '', title: '' })

const thumbnail = inject(guideThumbnailKey, false)
if (!thumbnail && (!props.id || !props.title)) throw new Error('A document example requires an id and a title')
if (!thumbnail && !props.sources?.length && props.source === undefined) {
  throw new Error(`Missing copyable source for ${props.id}`)
}
const primaryExample = thumbnail ? undefined : inject(internalPrimaryExampleKey, undefined)
const headingId = inject(internalExampleHeadingKey, undefined)
const unregisterExample = primaryExample?.register(props.id)
const isPrimaryExample = computed(() => primaryExample?.id.value === props.id)
const preview = useTemplateRef<HTMLElement>('preview')
onBeforeUnmount(() => unregisterExample?.())

const codePreferences = useState<Record<string, boolean>>('internal-code-preferences', () => ({}))
const route = useRoute()
const codeKey = `${route.path}#${props.id}`
const initiallyOpen = isPrimaryExample.value
const codeOpen = computed(() => codePreferences.value[codeKey] ?? initiallyOpen)
type Preparation = { load: Exclude<ExampleSource, string>; html: string | readonly ExampleSourceFile[] }
const prepared = shallowRef<Preparation>()
const loaded = computed(() => prepared.value && prepared.value.load === props.source ? prepared.value.html : undefined)
const resolvedSource = computed(() => typeof loaded.value === 'string' ? loaded.value : typeof props.source === 'string' ? props.source : undefined)
const shownFiles = computed(() => props.sources?.length ? props.sources : typeof loaded.value === 'object' ? loaded.value : undefined)
const { state, run: prepare, cancel } = useAsyncAction(async (): Promise<Preparation> => {
  const load = props.source
  const html = typeof load === 'function' ? await load() : undefined
  if (typeof load !== 'function' || !html) throw new Error('Example source is unavailable')
  return { load, html }
})

const codeLabel = computed(() => codeOpen.value ? '코드 접기' : state.value.status === 'failed' ? '코드 다시 불러오기' : '코드 보기')

const sourceDisclosureHandlers = defineComponentHandlers('Disclosure', {
  async 'update:modelValue'(open: boolean) {
    if (!open || props.sources?.length || loaded.value !== undefined || typeof props.source === 'string') {
      cancel()
      codePreferences.value[codeKey] = open
      return
    }

    const outcome = await prepare(undefined)
    if (outcome.status !== 'succeeded') return
    prepared.value = outcome.result
    codePreferences.value[codeKey] = true
  },
})

watch([() => props.source, () => props.sources?.[0]], () => cancel())
// Query parameters can differ from the URL used to prerender this document.
onMounted(() => watch(() => route.query.code, id => {
  if (id === props.id) codePreferences.value[codeKey] = true
}, { immediate: true }))
</script>

<template>
  <slot v-if="thumbnail" />
  <section v-else class="internal-example" :aria-labelledby="id">
    <InternalExampleHeading v-if="headingId !== id" :id :title :description />
    <UIDisclosure
      :model-value="codeOpen"
      class="internal-example__frame"
      variant="outline"
      :contentID="`${id}-source`"
      v-bind="sourceDisclosureHandlers"
    >
      <!-- Preview settings belong here. Controls that users operate in the example stay in its default slot. -->
      <div v-if="$slots.header" class="internal-example__header opus-field-layout" role="group" aria-label="미리보기 설정">
        <slot name="header" />
      </div>
      <div
        v-if="$slots.default"
        ref="preview"
        class="internal-example__preview opus-field-layout"
        :data-visual-state-source="(primaryExample?.visualStates && isPrimaryExample) || undefined"
        :class="{
          'internal-example__preview--wide': wide,
          'internal-example__preview--inline': inline,
          'internal-example__preview--sized': previewInlineSize && !inline,
        }"
        :style="previewInlineSize ? { '--internal-preview-inline-size': previewInlineSize } : undefined"
      >
        <slot />
      </div>
      <footer v-if="$slots.footer" class="internal-example__footer">
        <slot name="footer" />
      </footer>
      <div class="internal-example__code">
        <UIDisclosureTrigger
          class="internal-example__toggle"
          size="sm"
          variant="ghost"
          :loading="state.status === 'pending'"
          :aria-label="`${title} ${codeLabel}`"
        >
          {{ codeLabel }}
        </UIDisclosureTrigger>
        <UIDisclosureContent divided flush lazy-mount role="region" :aria-label="`${title} Vue 코드`">
          <div class="internal-example__source">
            <InternalSourceFiles v-if="shownFiles?.length" :files="shownFiles" />
            <InternalCodeBlock v-else :source="resolvedSource" gutter resizable />
          </div>
        </UIDisclosureContent>
      </div>
    </UIDisclosure>
  </section>
  <InternalVisualStates v-if="primaryExample?.visualStates && isPrimaryExample && $slots.default" :source="preview" />
</template>

<style scoped>
.internal-example {
  container: internal-example / inline-size;
  min-inline-size: 0;
  margin-block-end: var(--internal-example-trailing-space, 3rem);
}

.internal-example__frame {
  margin-block-start: var(--opus-space-lg);
}

.internal-example__preview {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  row-gap: var(--opus-space-md);
  justify-items: center;
  box-sizing: border-box;
  inline-size: 100%;
  min-inline-size: 0;
  max-inline-size: min(100%, var(--internal-preview-inline-size, 100%));
  margin-inline: auto;
  padding: calc(var(--opus-space-md) + var(--opus-space-sm)) var(--opus-space-md);
  /* An example shows a part of an app, whose text has the size of the theme and not that of this document. */
  font-size: var(--opus-font-size-body);
}

:where(.internal-example__preview--wide) > :deep(:not(button, .opus-button)) {
  inline-size: 100%;
  inline-size: stretch;
}

/* A button keeps its own width and sits at the start of the content it acts on. */
:where(.internal-example__preview--wide, .internal-example__preview--sized) > :deep(:is(button, .opus-button)) {
  justify-self: start;
}

/* A preview given a width lays its content out across that width, as a page column of that size would. */
.internal-example__preview--sized {
  justify-items: stretch;
}

.internal-example__preview--inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--opus-space-sm);
}

.internal-example__header,
.internal-example__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm) var(--opus-space-md);
  min-inline-size: 0;
  padding: var(--opus-space-sm) var(--opus-space-md);
}

.internal-example__header {
  border-start-start-radius: calc(var(--opus-expandable-radius) - var(--opus-frame-border-width));
  border-start-end-radius: calc(var(--opus-expandable-radius) - var(--opus-frame-border-width));
  background: var(--internal-demo-surface);
}

.internal-example__header:has(+ :is(.internal-example__preview, .internal-example__footer:not(:empty))) {
  border-block-end: var(--opus-frame-border-width) solid var(--opus-color-divider);
}

.internal-example__footer {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body);
  line-height: var(--opus-line-height-body);
  overflow-wrap: anywhere;
}

:is(.internal-example__header, .internal-example__footer):empty {
  display: none;
}

.internal-example__footer:has(> :deep(output)) {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-content: center;
  align-items: baseline;
  box-sizing: border-box;
  min-block-size: var(--opus-control-height-md);
  background: var(--opus-color-accent-soft);
}

.internal-example__footer:has(> :deep(output))::before {
  content: "결과";
  color: var(--opus-color-accent-ink);
  font-size: var(--opus-font-size-caption);
  font-weight: 650;
}

.internal-example__footer > :deep(output) {
  grid-column: 2;
  min-inline-size: 0;
  color: var(--opus-color-text);
  font-size: var(--opus-font-size-body);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.internal-example__footer > :deep(output:empty)::before {
  content: "아직 결과가 없습니다";
  color: var(--opus-color-text-muted);
  font-weight: 400;
}

.internal-example__preview > :deep(*) {
  max-inline-size: 100%;
}

.internal-example__code {
  display: grid;
}

/* The toggle spans the frame's last row, so its corners follow the frame and its focus ring stays inside. */
.internal-example__toggle {
  --opus-focus-ring-offset: calc(-1 * var(--opus-focus-ring-width));

  inline-size: 100%;
  border-radius: calc(var(--opus-expandable-radius) - var(--opus-frame-border-width));
}

:is(.internal-example__header, .internal-example__preview, .internal-example__footer:not(:empty)) ~ .internal-example__code > .internal-example__toggle {
  border-start-start-radius: 0;
  border-start-end-radius: 0;
}

.internal-example__toggle[aria-expanded="true"] {
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}

.internal-example__source {
  overflow: clip;
  border-end-start-radius: calc(var(--opus-expandable-radius) - var(--opus-frame-border-width));
  border-end-end-radius: calc(var(--opus-expandable-radius) - var(--opus-frame-border-width));
}

:is(.internal-example__header, .internal-example__preview, .internal-example__footer:not(:empty)) ~ .internal-example__code {
  border-block-start: var(--opus-frame-border-width) solid var(--opus-color-divider);
}

</style>
