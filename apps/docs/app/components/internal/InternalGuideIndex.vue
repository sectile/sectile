<script setup lang="ts">
import { getIslandHash, serializeIslandProps, type NuxtIslandResponse } from '#app'
import { computed, defineAsyncComponent, hydrateOnVisible, onScopeDispose, useTemplateRef } from 'vue'
import { chartGuideSlugs } from '~/data/chart-catalog'
import { componentGuidePreviewFraming } from '~/data/guide-preview-framing'
import { guidePreview } from '~/data/guide-previews'
import InternalGuideCard from '../guide-index/InternalGuideCard.vue'
import InternalGuideThumbnail from '../guide-index/InternalGuideThumbnail.vue'

const chartThumbnails = new Map(['chart', ...chartGuideSlugs].map(slug => [slug, defineAsyncComponent({
  loader: async () => (await guidePreview(slug).load()).default,
  hydrate: hydrateOnVisible(),
})]))
const { section } = defineProps<{ section: 'layouts' | 'components' }>()
const guides = useInternalGuides()
const nuxt = useNuxtApp()
const requestFetch = useRequestFetch()
const baseURL = useRuntimeConfig().app.baseURL
const previewKey = `docs-guide-thumbnails:${section}`
const islandName = 'InternalGuideIndexThumbnail'

async function loadThumbnails(signal: AbortSignal, initial?: true) {
  const props = serializeIslandProps({ section, initial })
  const path = `/__nuxt_island/${islandName}_${getIslandHash({ name: islandName, props })}.json`
  if (import.meta.prerender) prerenderRoutes(path)
  const { html, head } = await requestFetch<NuxtIslandResponse>(path, { baseURL, query: { props }, signal })

  let content: ParentNode
  if (import.meta.server) {
    const { parseHTML } = await import('linkedom')
    content = parseHTML(html).document
  } else {
    const template = document.createElement('template')
    template.innerHTML = html
    content = template.content
  }

  const previews = Object.fromEntries(Array.from(content.querySelectorAll<HTMLElement>('[data-guide-thumbnail]'),
    thumbnail => [thumbnail.dataset.guideThumbnail!, thumbnail.innerHTML]))
  return { previews, head }
}

// Static navigation already receives this batch in the route payload.
const { data, refresh } = useLazyAsyncData(previewKey, (_, { signal }) => loadThumbnails(signal), {
  server: !import.meta.dev,
})
// Live SSR can send the first cards while the browser requests the full batch.
const initial = import.meta.dev && (import.meta.server || (nuxt.isHydrating && nuxt.payload.serverRendered))
  ? useAsyncData(`${previewKey}:initial`, (_, { signal }) => loadThumbnails(signal, true))
  : undefined
const thumbnails = computed(() => data.value ?? initial?.data.value)
useHead(() => thumbnails.value?.head ?? {})
useGuideThumbnailFit(useTemplateRef<HTMLDivElement>('index'))

if (import.meta.hot) {
  const event = `nuxt-server-component:${islandName}`
  const updateThumbnails = () => { void refresh() }
  import.meta.hot.on(event, updateThumbnails)
  onScopeDispose(() => import.meta.hot?.off(event, updateThumbnails))
}
</script>

<template>
  <div ref="index" class="internal-guide-index">
    <InternalExampleSection v-for="(group, index) in guides[section]" :id="`guide-group-${index + 1}`" :key="group.title" :title="group.title">
      <ul class="internal-guide-index__cards" role="list">
        <li v-for="item in group.items" :key="item.path">
          <InternalGuideCard :path="item.path" :title="item.title" :description="item.description">
            <template #thumbnail>
              <InternalGuideThumbnail :framing="section === 'layouts' ? 'layout' : componentGuidePreviewFraming(item.slug)"
                :data-guide-preview="item.slug" :fit="false">
                <component v-if="section === 'components' && chartThumbnails.has(item.slug)" :is="chartThumbnails.get(item.slug)" />
                <div v-else-if="thumbnails?.previews[item.slug]" class="internal-guide-thumbnail__body"
                  v-html="thumbnails.previews[item.slug]"></div>
              </InternalGuideThumbnail>
            </template>
          </InternalGuideCard>
        </li>
      </ul>
    </InternalExampleSection>
  </div>
</template>

<style scoped>
.internal-guide-index { container: internal-guide-index / inline-size; }

.internal-guide-index__cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-lg);
  margin: 0;
  padding: 0;
  list-style: none;
}

@container internal-guide-index (inline-size >= 34rem) {
  .internal-guide-index__cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

.internal-guide-index__cards > li { min-inline-size: 0; }

.internal-guide-thumbnail__body { display: contents; }
.internal-guide-thumbnail__body > :deep(*) { max-inline-size: 100%; }
</style>
