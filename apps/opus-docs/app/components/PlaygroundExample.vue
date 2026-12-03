<script setup lang="ts">
import { defineComponentHandlers, useAsyncAction } from "@connextable/ui";
import { computed, inject, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { playgroundPrimaryExampleKey } from "~/utils/playground-primary-example";
import { guideThumbnailKey } from "~/utils/guide-thumbnail";
import type { ExampleSource, ExampleSourceFile } from "~/utils/example-source-file";
import type { VueExampleCode } from "~/utils/vue-example-templates";
import { preparePlaygroundCodeHighlight, type PlaygroundCodeHighlight } from "~/utils/playground-code-highlight";
import PlaygroundCodeBlock from "./PlaygroundCodeBlock.vue";
import PlaygroundSourceFiles from "./PlaygroundSourceFiles.vue";

const props = withDefaults(defineProps<{
  id?: string;
  title?: string;
  description?: string;
  source?: ExampleSource;
  sources?: readonly ExampleSourceFile[];
  code?: VueExampleCode;
  wide?: boolean;
  inline?: boolean;
  previewInlineSize?: string;
  // Include the footer when it demonstrates part of the copyable example.
  copyFooter?: boolean;
}>(), { id: "", title: "" });

const thumbnail = inject(guideThumbnailKey, false);
if (!thumbnail && (!props.id || !props.title)) throw new Error("A document example requires an id and a title");
if (!thumbnail && props.code === undefined && !props.sources?.length && props.source === undefined) {
  throw new Error(`Missing copyable source for ${props.id}`);
}
const primaryExample = thumbnail ? undefined : inject(playgroundPrimaryExampleKey, undefined);
const unregisterExample = primaryExample?.register(props.id);
const isPrimaryExample = computed(() => primaryExample?.id.value === props.id);
const preview = useTemplateRef<HTMLElement>("preview");
onBeforeUnmount(() => unregisterExample?.());

const codePreferences = useState<Record<string, boolean>>("playground-code-preferences", () => ({}));
const route = useRoute();
const codeKey = `${route.path}#${props.id}`;
const initiallyOpen = isPrimaryExample.value;
const codeOpen = computed(() => codePreferences.value[codeKey] ?? initiallyOpen);
type Preparation = { highlight: PlaygroundCodeHighlight } | { load: Exclude<ExampleSource, string>; html: string };
const prepared = shallowRef<Preparation>();
const preparedHighlight = computed(() => prepared.value && "highlight" in prepared.value ? prepared.value.highlight : undefined);
const resolvedSource = computed(() => prepared.value && "html" in prepared.value && prepared.value.load === props.source
  ? prepared.value.html : props.source);
const { state, run: prepare, cancel } = useAsyncAction(async (): Promise<Preparation> => {
  if (props.code !== undefined) return { highlight: await preparePlaygroundCodeHighlight(props.code, "vue", true) };
  const load = props.source;
  const html = typeof load === "function" ? await load() : undefined;
  if (typeof load !== "function" || !html) throw new Error("Example source is unavailable");
  return { load, html };
});

const codeLabel = computed(() => codeOpen.value ? "코드 접기" : state.value.status === "failed" ? "코드 다시 불러오기" : "코드 보기");

const sourceDisclosureHandlers = defineComponentHandlers("Disclosure", {
  async "onUpdate:modelValue"(open: boolean) {
    if (!open || props.sources?.length || props.code === undefined && typeof resolvedSource.value === "string") {
      cancel();
      codePreferences.value[codeKey] = open;
      return;
    }

    const outcome = await prepare(undefined);
    if (outcome.status !== "succeeded") return;
    prepared.value = outcome.result;
    codePreferences.value[codeKey] = true;
  },
});

watch([() => props.code, () => props.source, () => props.sources?.[0]], () => cancel());
// Query parameters can differ from the URL used to prerender this document.
onMounted(() => watch(() => route.query.code, id => {
  if (id === props.id) codePreferences.value[codeKey] = true;
}, { immediate: true }));
</script>

<template>
  <slot v-if="thumbnail" />
  <section v-else class="playground-example" :aria-labelledby="id">
    <h3 :id="id" data-playground-heading tabindex="-1">{{ title }}</h3>
    <p v-if="description" class="playground-example__description"><DocsInlineText :text="description" /></p>
    <UIDisclosure
      :model-value="codeOpen"
      class="playground-example__frame"
      variant="outline"
      :content-id="`${id}-source`"
      v-bind="sourceDisclosureHandlers"
    >
      <!-- Preview settings belong here. Controls that users operate in the example stay in its default slot. -->
      <div v-if="$slots.header" class="playground-example__header ui-field-layout" role="group" aria-label="미리보기 설정">
        <slot name="header" />
      </div>
      <div
        v-if="$slots.default"
        ref="preview"
        class="playground-example__preview ui-field-layout"
        :class="{ 'playground-example__preview--wide': wide, 'playground-example__preview--inline': inline }"
        :style="previewInlineSize ? { '--playground-preview-inline-size': previewInlineSize } : undefined"
      >
        <slot />
      </div>
      <footer v-if="$slots.footer" class="playground-example__footer">
        <slot name="footer" />
      </footer>
      <div class="playground-example__code">
        <UIDisclosureTrigger
          class="playground-example__toggle"
          size="sm"
          variant="ghost"
          :loading="state.status === 'pending'"
          :aria-label="`${title} ${codeLabel}`"
        >
          {{ codeLabel }}
        </UIDisclosureTrigger>
        <UIDisclosureContent divided flush lazy-mount role="region" :aria-label="`${title} Vue 코드`">
          <PlaygroundSourceFiles v-if="sources?.length" :files="sources" />
          <PlaygroundCodeBlock v-else :code="code" :source="resolvedSource" :prepared="preparedHighlight" gutter resizable />
        </UIDisclosureContent>
      </div>
    </UIDisclosure>
  </section>
  <PlaygroundVisualStates v-if="primaryExample?.visualStates && isPrimaryExample && preview" :source="preview" />
</template>

<style scoped>
.playground-example {
  container: playground-example / inline-size;
  min-inline-size: 0;
  margin-block-end: 3rem;
}

.playground-example > :is(h3, p) {
  margin: 0;
}

.playground-example > h3 {
  font-size: var(--playground-example-title-size);
  font-weight: 680;
  letter-spacing: var(--playground-section-title-tracking);
  overflow-wrap: anywhere;
}

.playground-example .playground-example__description {
  margin-block-start: 0.625rem;
  color: var(--ui-color-text-muted);
  word-break: keep-all;
  overflow-wrap: anywhere;
}

.playground-example__frame {
  margin-block-start: var(--ui-space-lg);
  background: var(--playground-document-surface);
}

.playground-example__preview {
  --ui-form-max-inline-size: 26rem;

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  row-gap: var(--ui-space-md);
  justify-items: center;
  box-sizing: border-box;
  inline-size: 100%;
  min-inline-size: 0;
  max-inline-size: min(100%, var(--playground-preview-inline-size, 100%));
  margin-inline: auto;
  padding: calc(var(--ui-space-md) + var(--ui-space-sm)) var(--ui-space-md);
}

:where(.playground-example__preview--wide) > :deep(*) {
  inline-size: 100%;
  inline-size: stretch;
}

.playground-example__preview--inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-sm);
}

.playground-example__preview:has(:deep([data-scope="editable"]:is([data-part="submit-trigger"], [data-part="cancel-trigger"]))) {
  padding-block: calc(var(--ui-space-md) + 2 * var(--ui-space-sm));
}

.playground-example__header,
.playground-example__footer {
  --ui-form-max-inline-size: 26rem;

  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-sm) var(--ui-space-md);
  min-inline-size: 0;
  padding: var(--ui-space-sm) var(--ui-space-md);
}

.playground-example__header {
  border-start-start-radius: calc(var(--ui-expandable-radius) - var(--ui-frame-border-width));
  border-start-end-radius: calc(var(--ui-expandable-radius) - var(--ui-frame-border-width));
  background: var(--playground-demo-surface);
}

.playground-example__header:has(+ :is(.playground-example__preview, .playground-example__footer:not(:empty))) {
  border-block-end: var(--ui-frame-border-width) solid var(--ui-color-divider);
}

.playground-example__footer {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  line-height: var(--ui-line-height-body);
  overflow-wrap: anywhere;
}

:is(.playground-example__header, .playground-example__footer):empty {
  display: none;
}

.playground-example__footer:has(> :deep(output)) {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-content: center;
  align-items: baseline;
  box-sizing: border-box;
  min-block-size: var(--ui-control-height);
  background: var(--ui-color-accent-soft);
}

.playground-example__footer:has(> :deep(output))::before {
  content: "결과";
  color: var(--ui-color-accent);
  font-size: var(--ui-font-size-metadata);
  font-weight: 650;
}

.playground-example__footer > :deep(output) {
  grid-column: 2;
  min-inline-size: 0;
  color: var(--ui-color-text);
  font-size: var(--ui-font-size-body);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.playground-example__footer > :deep(output:empty)::before {
  content: "아직 결과가 없습니다";
  color: var(--ui-color-text-muted);
  font-weight: 400;
}

.playground-example__preview > :deep(*) {
  max-inline-size: 100%;
}

.playground-example__code {
  display: grid;
  overflow: clip;
  border-end-start-radius: calc(var(--ui-expandable-radius) - var(--ui-frame-border-width));
  border-end-end-radius: calc(var(--ui-expandable-radius) - var(--ui-frame-border-width));
}

:is(.playground-example__header, .playground-example__preview, .playground-example__footer:not(:empty)) ~ .playground-example__code {
  border-block-start: var(--ui-frame-border-width) solid var(--ui-color-divider);
}

.playground-example__toggle {
  --ui-control-size-height: 1.75rem;
  --ui-control-size-padding-block: var(--ui-space-2xs);
  --ui-control-size-font: var(--ui-font-size-metadata);
  --ui-control-size-radius: 0;
  --ui-focus-ring-offset: calc(-1 * (var(--ui-focus-ring-width) + var(--ui-space-xs)));

  inline-size: 100%;
  white-space: nowrap;
}

</style>
