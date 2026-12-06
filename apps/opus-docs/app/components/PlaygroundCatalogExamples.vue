<script setup lang="ts">
import { computed, type Component } from "vue";
import type { ArrangedCatalogSection } from "~/data/catalog-example-sections";
import { catalogExampleSourcePath } from "~/data/catalog-guides";

const { sections, wide } = defineProps<{
  sections: readonly ArrangedCatalogSection[];
  wide?: boolean;
}>();

const previews = import.meta.glob<Component>("./catalog/examples/*.vue", { import: "default" });
const sources = import.meta.glob<string | undefined>(["./catalog/examples/*.vue", "./catalog/sources/*.vue"], {
  import: "default", query: "?example-code&raw",
});

const chapters = computed(() => sections.map(section => ({
  ...section,
  examples: section.examples.map(example => {
    const path = `./catalog/examples/${example.id}.vue`;
    const sourcePath = `./catalog/${catalogExampleSourcePath(`examples/${example.id}.vue`, example.sourceFile)}`;
    return { ...example, load: previews[path]!, presentation: {
      id: example.id,
      title: example.title,
      description: example.description,
      source: sources[sourcePath]!,
      wide,
      timeline: example.timeline,
    } };
  }),
})));
</script>

<template>
  <PlaygroundExampleSection v-for="chapter in chapters" :id="chapter.id" :key="chapter.id" :title="chapter.title">
    <nav v-if="chapter.compactOutline" :aria-label="`${chapter.title} 예제`">
      <ul class="playground-catalog-example-links" role="list">
        <li v-for="example in chapter.examples" :key="example.id">
          <UIAnchor :to="'#' + example.id" no-prefetch>{{ example.title }}</UIAnchor>
        </li>
      </ul>
    </nav>
    <PlaygroundDeferredExample
      v-for="example in chapter.examples"
      :key="example.id"
      :example="example.presentation"
      :framed="example.framed"
      :load="example.load"
      :restore="example.restore"
      :omit-from-outline="chapter.compactOutline"
    />
  </PlaygroundExampleSection>
</template>

<style scoped>
.playground-catalog-example-links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-xs) var(--ui-space-md);
  margin: 0 0 calc(var(--ui-space-lg) * 2);
  padding: 0;
  list-style: none;
  font-size: var(--ui-font-size-body-sm);
}
</style>
