<script setup lang="ts">
import { ArrowRight } from '@lucide/vue'
import { computed } from 'vue'
import { referenceBlocks, type ReferenceRow } from '~/data/catalog-reference'
import { publicApiPath, publicApiSlug, resolveGuideMember } from '~/data/public-api'
import { items as publicApiItems } from '#build/docs-public-api.js'
import { load } from '#build/docs-public-api-load.js'

const props = defineProps<{
  component: string
  apiName?: string
  parts: readonly ReferenceRow[]
  api: readonly ReferenceRow[]
}>()
const route = useRoute()
const { data: documentedApi, execute } = useAsyncData(`guide-api:${route.path}`, async () => {
  const entries = props.api
  const names = new Set(entries.map(entry => entry.owner ?? props.component))
  const details = new Map(await Promise.all([...names].map(async name =>
    [name, await load(publicApiSlug(name), name)] as const)))
  return entries.map(entry => {
    const declaration = resolveGuideMember(details.get(entry.owner ?? props.component), entry)
    return {
      ...entry,
      description: declaration?.description || entry.description,
      declaration,
    }
  })
}, { immediate: import.meta.server })
const publicNames = new Set(publicApiItems.map(item => item.name))
const primaryApi = computed(() => props.apiName ?? props.component)
const sections = computed(() => [
  { id: 'parts' as const, title: '구성 컴포넌트', entries: props.parts },
  { id: 'api' as const, title: '주요 API', entries: documentedApi.value ?? props.api },
].filter(section => section.entries.length).map(section => ({
  ...section,
  blocks: referenceBlocks(section.entries, section.id, props.component).map(block => ({
    ...block,
  })),
})))

function loadDeclarations() {
  if (props.api.length && !documentedApi.value) void execute()
}
</script>

<template>
  <UIInView v-if="sections.length" class="internal-reference" once fallback root-margin="360px 0px" @enter="loadDeclarations">
    <InternalExampleSection v-for="section in sections" :id="section.id" :key="section.id" :title="section.title">
      <div
        v-for="block in section.blocks"
        :key="block.id"
        class="internal-reference__block"
      >
        <section
          v-for="group in block.groups"
          :key="group.id"
          class="internal-reference__group internal-reference-frame"
          :aria-labelledby="`${section.id}-${group.id}`"
        >
          <h3
            :id="`${section.id}-${group.id}`"
            class="internal-reference__group-heading"
            data-internal-heading
            tabindex="-1"
          >
            <code v-if="block.owner">{{ `${block.owner} ` }}</code>
            <span>{{ group.title }}</span>
          </h3>
          <dl class="internal-reference__entries">
            <InternalReferenceRow v-for="(entry, index) in group.entries" :id="entry.anchor" :key="entry.name" :tabindex="entry.anchor ? -1 : undefined"
              :name="entry.label ?? entry.name" :declaration="entry.declaration" :content-id="`${section.id}-${group.id}-type-${index}`">
              <template #term>
                <code>{{ entry.label ?? entry.name }}</code>
                <span v-if="entry.declaration?.default ?? entry.default" class="internal-reference__meta">
                  <span>기본값</span><code>{{ entry.declaration?.default ?? entry.default }}</code>
                </span>
              </template>
              <p><InternalInlineText :text="entry.description" /></p>
              <UIAnchor v-if="publicNames.has(entry.anchor ?? entry.name)"
                class="internal-reference__api-link" :to="publicApiPath(publicApiSlug(entry.anchor ?? entry.name))" underline="hover">
                <span>API 레퍼런스</span><ArrowRight aria-hidden="true" />
              </UIAnchor>
              <UIAnchor v-if="entry.exampleLink" class="internal-reference__example" data-guide-example-link :to="entry.exampleLink.to" underline="hover">
                <span>{{ entry.exampleLink.label }}</span><ArrowRight aria-hidden="true" />
              </UIAnchor>
            </InternalReferenceRow>
          </dl>
        </section>
      </div>
      <p v-if="section.id === 'api' && publicNames.has(primaryApi)" id="declared-api">
        <UIAnchor :to="publicApiPath(publicApiSlug(primaryApi))" underline="hover">{{ primaryApi }} 전체 API</UIAnchor>
      </p>
    </InternalExampleSection>
  </UIInView>
</template>

<style scoped>
.internal-reference {
  container: internal-reference / inline-size;
  min-inline-size: 0;
}

.internal-reference__group {
  border-color: var(--opus-color-border);
}

.internal-reference__group + .internal-reference__group {
  margin-block-start: var(--opus-space-md);
}

.internal-reference__group-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--opus-space-xs) var(--opus-space-md);
  margin: 0;
  padding: var(--opus-space-sm) var(--opus-space-lg);
  border-block-end: 1px solid var(--opus-color-divider);
  background: var(--opus-color-surface-muted);
  color: var(--opus-color-text);
  font-size: var(--opus-font-size-body);
  font-weight: 700;
  overflow-wrap: anywhere;
}

.internal-reference__group-heading > code {
  min-inline-size: 0;
  font-family: var(--opus-font-mono);
}

.internal-reference__group-heading > code + span {
  margin-inline-start: auto;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body);
  font-weight: 600;
  text-align: end;
  word-break: keep-all;
}

.internal-reference__entries {
  margin: 0;
}

.internal-reference__entries > div {
  --internal-reference-row-inset: var(--opus-space-lg);
  display: grid;
  grid-template-columns: minmax(0, 16rem) minmax(0, 1fr);
  column-gap: var(--opus-space-xl);
  align-items: start;
  padding: var(--opus-space-md) var(--opus-space-lg);
  overflow-wrap: anywhere;
}

.internal-reference__entries > div + div {
  border-block-start: 1px solid var(--opus-color-divider);
}

.internal-reference__entries > div:target {
  background: var(--opus-color-accent-soft);
}

.internal-reference__entries dt > code,
.internal-reference__entries dt a > code {
  color: var(--opus-color-accent-ink);
  font-weight: 700;
}

.internal-reference__entries code {
  font-family: var(--opus-font-mono);
  font-size: var(--opus-font-size-body);
}

.internal-reference__entries p {
  margin: 0;
}

.internal-reference__entries :deep(dd) {
  color: var(--opus-color-text);
  font-size: var(--opus-font-size-body);
  line-height: 1.55;
  word-break: keep-all;
}

.internal-reference__meta {
  display: grid;
  grid-template-columns: 2.75rem minmax(0, 1fr);
  gap: var(--opus-space-xs);
  align-items: baseline;
  margin-block-start: var(--opus-space-2xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
}

.internal-reference__meta :deep(code) {
  color: var(--opus-color-text);
  font-size: inherit;
}

.internal-reference__example,
.internal-reference__api-link {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-xs);
  max-inline-size: 100%;
  margin-block-start: var(--opus-space-xs);
  margin-inline-end: var(--opus-space-md);
}

:is(.internal-reference__example, .internal-reference__api-link) svg {
  flex: none;
}

@container internal-reference (width < 34rem) {
  .internal-reference__entries > div {
    grid-template-columns: minmax(0, 1fr);
  }

  .internal-reference__entries :deep(.internal-reference-row > dd:first-of-type) {
    margin-block-start: var(--opus-space-sm);
  }
}
</style>
