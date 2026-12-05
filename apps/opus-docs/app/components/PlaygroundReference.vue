<script setup lang="ts">
import { ArrowRight } from "@lucide/vue";
import { computed } from "vue";
import { referenceBlocks, type ReferenceRow } from "~/data/catalog-reference";
import { guideExampleLink } from "~/data/guide-example-labels";
import { publicApiPath, publicApiSlug, resolveGuideMember } from "~/data/public-api";
import { items as publicApiItems, load } from "#build/docs-public-api.js";

const props = defineProps<{
  component: string;
  apiName?: string;
  parts: readonly ReferenceRow[];
  api: readonly ReferenceRow[];
}>();
const route = useRoute();
const slug = computed(() => route.path.split("/").filter(Boolean).at(-1) ?? "");
const { data: documentedApi, execute } = useAsyncData(`guide-api:${route.path}`, async () => {
  const entries = props.api;
  const names = new Set(entries.map(entry => entry.owner ?? props.component));
  const details = new Map(await Promise.all([...names].map(async name =>
    [name, await load[publicApiSlug(name)]?.()] as const)));
  return entries.map(entry => {
    const declaration = resolveGuideMember(details.get(entry.owner ?? props.component), entry);
    return {
      ...entry,
      description: declaration?.description || entry.description,
      declaration,
    };
  });
}, { immediate: import.meta.server });
const publicNames = new Set(publicApiItems.map(item => item.name));
const primaryApi = computed(() => props.apiName ?? props.component);
const sections = computed(() => [
  { id: "parts" as const, title: "구성 컴포넌트", entries: props.parts },
  { id: "api" as const, title: "주요 API", entries: documentedApi.value ?? props.api },
].filter(section => section.entries.length).map(section => ({
  ...section,
  blocks: referenceBlocks(section.entries, section.id, props.component).map(block => ({
    ...block,
    groups: block.groups.map(group => ({
      ...group,
      entries: group.entries.map(entry => ({
        ...entry,
        exampleLink: entry.example ? guideExampleLink(slug.value, entry.example) : undefined,
      })),
    })),
  })),
})));

function loadDeclarations() {
  if (props.api.length && !documentedApi.value) void execute();
}
</script>

<template>
  <UIInView v-if="sections.length" class="playground-reference" once fallback root-margin="360px 0px" @enter="loadDeclarations">
    <PlaygroundExampleSection v-for="section in sections" :id="section.id" :key="section.id" :title="section.title">
      <div
        v-for="block in section.blocks"
        :key="block.id"
        class="playground-reference__block"
      >
        <section
          v-for="group in block.groups"
          :key="group.id"
          class="playground-reference__group docs-reference-frame"
          :aria-labelledby="`${section.id}-${group.id}`"
        >
          <h3
            :id="`${section.id}-${group.id}`"
            class="playground-reference__group-heading"
            data-playground-heading
            tabindex="-1"
          >
            <code v-if="block.owner">{{ `${block.owner} ` }}</code>
            <span>{{ group.title }}</span>
          </h3>
          <dl class="playground-reference__entries">
            <DocsReferenceRow v-for="entry in group.entries" :id="entry.anchor" :key="entry.name" :tabindex="entry.anchor ? -1 : undefined"
              :name="entry.label ?? entry.name" :declaration="entry.declaration">
              <template #term>
                <code>{{ entry.label ?? entry.name }}</code>
                <span v-if="entry.default" class="playground-reference__meta">
                  <span>기본값</span><code>{{ entry.default }}</code>
                </span>
              </template>
              <p><DocsInlineText :text="entry.description" /></p>
              <UIAnchor v-if="publicNames.has(entry.anchor ?? entry.name)"
                class="playground-reference__api-link" :to="publicApiPath(publicApiSlug(entry.anchor ?? entry.name))">
                <span>API 레퍼런스</span><ArrowRight aria-hidden="true" />
              </UIAnchor>
              <UIAnchor v-if="entry.exampleLink" class="playground-reference__example" data-guide-example-link :to="entry.exampleLink.to">
                <span>{{ entry.exampleLink.label }}</span><ArrowRight aria-hidden="true" />
              </UIAnchor>
            </DocsReferenceRow>
          </dl>
        </section>
      </div>
      <p v-if="section.id === 'api' && publicNames.has(primaryApi)" id="declared-api" class="playground-reference__full-api">
        <UIAnchor :to="publicApiPath(publicApiSlug(primaryApi))">{{ primaryApi }} 전체 API</UIAnchor>
      </p>
    </PlaygroundExampleSection>
  </UIInView>
</template>

<style scoped>
.playground-reference {
  container: playground-reference / inline-size;
  min-inline-size: 0;
}

.playground-reference__full-api { margin-block: var(--ui-space-lg) 0; }

.playground-reference__block + .playground-reference__block {
  margin-block-start: 2.5rem;
}

.playground-reference__group {
  border-color: var(--ui-color-border);
}

.playground-reference__group + .playground-reference__group {
  margin-block-start: var(--ui-space-md);
}

.playground-reference__group-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--ui-space-xs) var(--ui-space-md);
  margin: 0;
  padding: var(--ui-space-sm) var(--ui-space-lg);
  border-block-end: 1px solid var(--ui-color-divider);
  background: var(--ui-color-surface-muted);
  color: var(--ui-color-text);
  font-size: var(--ui-font-size-body);
  font-weight: 700;
  overflow-wrap: anywhere;
}

.playground-reference__group-heading > code {
  min-inline-size: 0;
  font-family: var(--ui-font-mono);
}

.playground-reference__group-heading > code + span {
  margin-inline-start: auto;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-weight: 600;
  text-align: end;
  word-break: keep-all;
}

.playground-reference__entries {
  margin: 0;
}

.playground-reference__entries > div {
  --docs-reference-row-inset: var(--ui-space-lg);
  display: grid;
  grid-template-columns: minmax(0, 16rem) minmax(0, 1fr);
  column-gap: var(--ui-space-xl);
  align-items: start;
  padding: var(--ui-space-md) var(--ui-space-lg);
  overflow-wrap: anywhere;
}

.playground-reference__entries > div + div {
  border-block-start: 1px solid var(--ui-color-divider);
}

.playground-reference__entries > div:target {
  background: var(--ui-color-accent-soft);
}

.playground-reference__entries dt > code,
.playground-reference__entries dt a > code {
  color: var(--ui-color-accent);
  font-weight: 700;
}

.playground-reference__entries code {
  font-family: var(--ui-font-mono);
  font-size: var(--ui-font-size-body-sm);
}

.playground-reference__entries p {
  margin: 0;
}

.playground-reference__entries :deep(dd) {
  color: var(--ui-color-text);
  font-size: var(--ui-font-size-body);
  line-height: 1.55;
  word-break: keep-all;
}

.playground-reference__meta {
  display: grid;
  grid-template-columns: 2.75rem minmax(0, 1fr);
  gap: var(--ui-space-xs);
  align-items: baseline;
  margin-block-start: var(--ui-space-2xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

.playground-reference__meta :deep(code) {
  color: var(--ui-color-text);
  font-size: inherit;
}

.playground-reference__example,
.playground-reference__api-link {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-xs);
  max-inline-size: 100%;
  margin-block-start: var(--ui-space-xs);
  font-size: var(--ui-font-size-body-sm);
}

:is(.playground-reference__example, .playground-reference__api-link) svg {
  flex: none;
}

@container playground-reference (width < 34rem) {
  .playground-reference__entries > div {
    grid-template-columns: minmax(0, 1fr);
  }

  .playground-reference__entries :deep(.docs-reference-row > dd:first-of-type) {
    margin-block-start: var(--ui-space-sm);
  }
}
</style>
