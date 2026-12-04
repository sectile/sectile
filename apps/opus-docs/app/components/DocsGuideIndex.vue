<script setup lang="ts">
import { reactive, useTemplateRef } from "vue";
import { componentGuidePreviewFraming } from "~/data/guide-preview-framing";
import DocsGuideCard from "./guide-index/DocsGuideCard.vue";
import DocsGuideThumbnail from "./guide-index/DocsGuideThumbnail.vue";

const { section } = defineProps<{ section: "layouts" | "components" }>();
const guides = useDocsGuides();
const nuxt = useNuxtApp();
const thumbnailIsland = "DocsGuideIndexThumbnail";
const prerendered = useState("docs-guide-index-prerendered", () => import.meta.prerender);
const hasInitialMarkup = import.meta.server || (nuxt.isHydrating && nuxt.payload.serverRendered);
const renderAll = hasInitialMarkup && prerendered.value;
// Seed two rows in live SSR. Static output already includes every preview.
const initialPreviews = new Set(hasInitialMarkup
  ? guides[section].flatMap(group => group.items).slice(0, 4).map(item => item.slug)
  : []);
const nearbyPreviews = reactive(new Set<string>());

if (import.meta.prerender) {
  nuxt.hook("app:rendered", () => {
    // The previews are already in the HTML. Keep their styles for hydration
    // without scheduling every island when Nuxt reads the navigation payload.
    for (const [key, preview] of Object.entries(nuxt.payload.data)) {
      if (key.startsWith(`${thumbnailIsland}_`)) nuxt.payload.data[key] = { head: preview?.head };
    }
  });
}

useGuideThumbnailFit(useTemplateRef<HTMLDivElement>("index"), (thumbnail, visible) => {
  const slug = thumbnail.dataset.guidePreview;
  if (!slug || renderAll || initialPreviews.has(slug)) return;
  if (visible) nearbyPreviews.add(slug);
  else nearbyPreviews.delete(slug);
});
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
                <NuxtIsland v-if="renderAll || initialPreviews.has(item.slug) || nearbyPreviews.has(item.slug)"
                  :name="thumbnailIsland" :props="{ slug: item.slug }" lazy />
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
</style>
