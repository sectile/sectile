<script setup lang="ts">
import { guidePreview } from "~/data/guide-previews";
import DocsGuideCard from "./guide-index/DocsGuideCard.vue";

const { section } = defineProps<{ section: "layouts" | "components" }>();
const guides = useDocsGuides();
</script>

<template>
  <div class="docs-guide-index">
    <PlaygroundExampleSection v-for="(group, index) in guides[section]" :id="`guide-group-${index + 1}`" :key="group.title" :title="group.title">
      <ul class="docs-guide-index__cards" role="list">
        <li v-for="item in group.items" :key="item.path">
          <DocsGuideCard :path="item.path" :title="item.title" :description="item.description" :preview="guidePreview(item.slug)" />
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
