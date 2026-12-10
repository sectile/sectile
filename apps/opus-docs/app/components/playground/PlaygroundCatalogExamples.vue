<script setup lang="ts">
import { computed, type Component } from "vue";
import type { ArrangedCatalogSection } from "~/data/catalog-example-sections";
import { catalogExampleSourcePath } from "~/data/catalog-example-paths";

const { sections, wide } = defineProps<{
  sections: readonly ArrangedCatalogSection[];
  wide?: boolean;
}>();

const previews = import.meta.glob<Component>("../catalog/examples/*.vue", { import: "default" });
const sources = import.meta.glob<string | undefined>(["../catalog/examples/*.vue", "../catalog/sources/*.vue"], {
  import: "default", query: "?example-code&raw",
});

const chapters = computed(() => sections.map(section => ({
  ...section,
  examples: section.examples.map(example => {
    const path = `../catalog/examples/${example.id}.vue`;
    const sourcePath = `../catalog/${catalogExampleSourcePath(`examples/${example.id}.vue`, example.sourceFile)}`;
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
    <PlaygroundDeferredExample
      v-for="example in chapter.examples"
      :key="example.id"
      :example="example.presentation"
      :framed="example.framed"
      :load="example.load"
      :restore="example.restore"
    />
  </PlaygroundExampleSection>
</template>
