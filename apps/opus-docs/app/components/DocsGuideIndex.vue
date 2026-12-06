<script setup lang="ts">
import { getIslandHash, serializeIslandProps, type NuxtIslandResponse } from "#app";
import { computed, onScopeDispose, useTemplateRef } from "vue";
import { componentGuidePreviewFraming } from "~/data/guide-preview-framing";
import DocsGuideCard from "./guide-index/DocsGuideCard.vue";
import DocsGuideThumbnail from "./guide-index/DocsGuideThumbnail.vue";

const ChartThumbnail = defineLazyHydrationComponent("visible", () => import("./catalog/sources/chart.vue"));
const LineChartThumbnail = defineLazyHydrationComponent("visible", () => import("./catalog/sources/line-chart.vue"));
const BarChartThumbnail = defineLazyHydrationComponent("visible", () => import("./catalog/sources/bar-chart.vue"));
const { section } = defineProps<{ section: "layouts" | "components" }>();
const guides = useDocsGuides();
const nuxt = useNuxtApp();
const requestFetch = useRequestFetch();
const baseURL = useRuntimeConfig().app.baseURL;
const previewKey = `docs-guide-thumbnails:${section}`;
const islandName = "DocsGuideIndexThumbnail";

async function loadThumbnails(signal: AbortSignal, initial?: true) {
  const props = serializeIslandProps({ section, initial });
  const path = `/__nuxt_island/${islandName}_${getIslandHash({ name: islandName, props })}.json`;
  if (import.meta.prerender) prerenderRoutes(path);
  const { html, head } = await requestFetch<NuxtIslandResponse>(path, { baseURL, query: { props }, signal });

  let content: ParentNode;
  if (import.meta.server) {
    const { parseHTML } = await import("linkedom");
    content = parseHTML(html).document;
  } else {
    const template = document.createElement("template");
    template.innerHTML = html;
    content = template.content;
  }

  const previews = Object.fromEntries(Array.from(content.querySelectorAll<HTMLElement>("[data-guide-thumbnail]"),
    thumbnail => [thumbnail.dataset.guideThumbnail!, thumbnail.innerHTML]));
  return { previews, head };
}

// Static navigation already receives this batch in the route payload.
const { data, refresh } = useLazyAsyncData(previewKey, (_, { signal }) => loadThumbnails(signal), {
  server: !import.meta.dev,
});
// Live SSR can send the first cards while the browser requests the full batch.
const initial = import.meta.dev && (import.meta.server || (nuxt.isHydrating && nuxt.payload.serverRendered))
  ? useAsyncData(`${previewKey}:initial`, (_, { signal }) => loadThumbnails(signal, true))
  : undefined;
const thumbnails = computed(() => data.value ?? initial?.data.value);
useHead(() => thumbnails.value?.head ?? {});
useGuideThumbnailFit(useTemplateRef<HTMLDivElement>("index"));

if (import.meta.hot) {
  const event = `nuxt-server-component:${islandName}`;
  const updateThumbnails = () => { void refresh(); };
  import.meta.hot.on(event, updateThumbnails);
  onScopeDispose(() => import.meta.hot?.off(event, updateThumbnails));
}
</script>

<template>
  <div ref="index" class="docs-guide-index">
    <PlaygroundExampleSection v-for="(group, index) in guides[section]" :id="`guide-group-${index + 1}`" :key="group.title" :title="group.title">
      <ul class="docs-guide-index__cards" role="list">
        <li v-for="item in group.items" :key="item.path">
          <DocsGuideCard :path="item.path" :title="item.title" :description="item.description">
            <template #thumbnail>
              <DocsGuideThumbnail :framing="section === 'layouts' ? 'layout' : componentGuidePreviewFraming(item.slug)"
                :data-guide-preview="item.slug" :fit="false">
                <ChartThumbnail v-if="section === 'components' && item.slug === 'chart'" />
                <LineChartThumbnail v-else-if="section === 'components' && item.slug === 'line-chart'" />
                <BarChartThumbnail v-else-if="section === 'components' && item.slug === 'bar-chart'" />
                <div v-else-if="thumbnails?.previews[item.slug]" class="docs-guide-thumbnail__body"
                  v-html="thumbnails.previews[item.slug]"></div>
              </DocsGuideThumbnail>
            </template>
          </DocsGuideCard>
        </li>
      </ul>
    </PlaygroundExampleSection>
  </div>
</template>

<style scoped>
.docs-guide-index { container: docs-guide-index / inline-size; }

.docs-guide-index__cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--ui-space-lg);
  margin: 0;
  padding: 0;
  list-style: none;
}

@container docs-guide-index (inline-size >= 34rem) {
  .docs-guide-index__cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

.docs-guide-index__cards > li { min-inline-size: 0; }

.docs-guide-thumbnail__body { display: contents; }
.docs-guide-thumbnail__body > :deep(*) { max-inline-size: 100%; }
</style>
