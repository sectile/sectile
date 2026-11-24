<script setup lang="ts">
import { UIDisclosure, UIDisclosureContent, UIDisclosureTrigger } from "@connextable/ui";
import { computed, inject, onBeforeUnmount, ref, useTemplateRef, watch } from "vue";
import { playgroundPrimaryExampleKey } from "~/utils/playground-primary-example";
import PlaygroundCodeBlock from "./PlaygroundCodeBlock.vue";

const props = defineProps<{
  id: string;
  title: string;
  description?: string;
  source?: string | (() => Promise<string>);
  code?: string;
  wide?: boolean;
  inline?: boolean;
  pending?: boolean;
  // Includes the footer in the standalone code generated for this example.
  copyFooter?: boolean;
}>();

const primaryExample = inject(playgroundPrimaryExampleKey, undefined);
const unregisterExample = primaryExample?.register(props.id);
const isPrimaryExample = computed(() => primaryExample?.id.value === props.id);
const preview = useTemplateRef<HTMLElement>("preview");
onBeforeUnmount(() => unregisterExample?.());

const codePreferences = useState<Record<string, boolean>>("playground-code-preferences", () => ({}));
const codeKey = `${useRoute().path}#${props.id}`;
const initiallyOpen = isPrimaryExample.value;
const codeOpen = computed({
  get: () => codePreferences.value[codeKey] ?? initiallyOpen,
  set: (open) => { codePreferences.value[codeKey] = open; },
});
const hasOpenedCode = ref(false);
const loadedSource = ref<string>();
const sourceFailed = ref(false);
const renderedSource = computed(() => typeof props.source === "string" ? props.source : loadedSource.value);
let loadingSource = false;

async function revealSource(open: boolean) {
  if (!open) return;
  hasOpenedCode.value = true;
  if (typeof props.source !== "function" || loadingSource || loadedSource.value !== undefined) return;

  loadingSource = true;
  sourceFailed.value = false;
  try {
    loadedSource.value = await props.source();
  } catch {
    sourceFailed.value = true;
  } finally {
    loadingSource = false;
  }
}

watch(codeOpen, revealSource, { immediate: true });
</script>

<template>
  <section class="playground-example" :aria-labelledby="id">
    <h3 :id="id" data-playground-heading tabindex="-1">{{ title }}</h3>
    <p v-if="description" class="playground-example__description">{{ description }}</p>
    <UIDisclosure
      v-model="codeOpen"
      class="playground-example__frame"
      variant="outline"
      :content-id="`${id}-source`"
    >
      <header v-if="$slots.header" class="playground-example__header ui-field-layout">
        <slot name="header" />
      </header>
      <div
        ref="preview"
        class="playground-example__preview ui-field-layout"
        :class="{ 'playground-example__preview--wide': wide, 'playground-example__preview--inline': inline }"
      >
        <slot />
      </div>
      <footer v-if="$slots.footer" class="playground-example__footer">
        <span class="playground-example__result-label">결과</span>
        <slot name="footer" />
      </footer>
      <div v-if="!pending" class="playground-example__code-bar">
        <UIDisclosureTrigger
          class="playground-example__toggle"
          size="sm"
          variant="ghost"
          :aria-label="`${title} 코드 ${codeOpen ? '접기' : '보기'}`"
        >
          {{ codeOpen ? "코드 접기" : "코드 보기" }}
        </UIDisclosureTrigger>
      </div>
      <UIDisclosureContent
        v-if="!pending"
        divided flush role="region"
        :aria-label="`${title} Vue 코드`"
      >
        <PlaygroundCodeBlock v-if="hasOpenedCode && code !== undefined" :code="code" resizable />
        <PlaygroundCodeBlock v-else-if="hasOpenedCode && renderedSource" resizable>
          <div v-html="renderedSource" />
        </PlaygroundCodeBlock>
        <p v-else-if="hasOpenedCode" class="playground-example__source-status" role="status">
          {{ sourceFailed ? "코드를 불러오지 못했습니다. 코드를 다시 열어 주세요." : "코드를 불러오는 중입니다." }}
        </p>
      </UIDisclosureContent>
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

.playground-example .playground-example__source-status {
  padding: var(--ui-space-sm) var(--ui-space-md);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.playground-example__frame {
  margin-block-start: var(--ui-space-lg);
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
  border-block-end: 1px solid var(--ui-color-divider);
}

.playground-example__footer {
  border-block-start: 1px solid var(--ui-color-divider);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  line-height: var(--ui-line-height-body);
  overflow-wrap: anywhere;
}

.playground-example__result-label {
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

.playground-example__footer:has(> :deep(output)) .playground-example__result-label {
  display: block;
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

.playground-example__code-bar {
  display: grid;
  border-block-start: 1px solid var(--ui-color-divider);
}

.playground-example__toggle {
  --ui-control-size-height: 1.75rem;
  --ui-control-size-padding-block: var(--ui-space-2xs);
  --ui-control-size-font: var(--ui-font-size-metadata);
  --ui-control-size-radius: 0;
  --ui-focus-ring-offset: calc(-1 * var(--ui-focus-ring-width));

  inline-size: 100%;
  white-space: nowrap;
}

.playground-example__toggle[aria-expanded="false"] {
  border-end-start-radius: calc(var(--ui-expandable-radius) - var(--ui-frame-border-width));
  border-end-end-radius: calc(var(--ui-expandable-radius) - var(--ui-frame-border-width));
}

</style>
