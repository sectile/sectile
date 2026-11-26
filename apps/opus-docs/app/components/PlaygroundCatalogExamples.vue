<script setup lang="ts">
import type { Component } from "vue";
import { arrangeCatalogExamples } from "~/data/catalog-example-sections";
import { catalogExampleSourcePath, type CatalogExample, type CatalogExampleSection } from "~/data/catalog-guides";

const { examples, groups, wide } = defineProps<{
  examples: readonly CatalogExample[];
  groups?: readonly CatalogExampleSection[];
  wide?: boolean;
}>();

const previews = import.meta.glob<Component>("./catalog/examples/*.vue", { import: "default" });
const sources = import.meta.glob<string | undefined>(["./catalog/examples/*.vue", "./catalog/sources/*.vue"], {
  import: "default", query: "?example-code&raw",
});

// Resolve this page's previews with the route. Closed source panels load separately.
const phases = await Promise.all(arrangeCatalogExamples(examples, groups).map(async phase => ({
  ...phase,
  examples: await Promise.all(phase.examples.map(async example => {
    const path = `./catalog/examples/${example.id}.vue`;
    const preview = await previews[path]!();
    const sourcePath = `./catalog/${catalogExampleSourcePath(`examples/${example.id}.vue`, example.sourceFile)}`;
    const loadSource = sources[sourcePath]!;
    return { ...example, preview, source: loadSource };
  })),
})));

</script>

<template>
  <PlaygroundExampleSection v-for="phase in phases" :id="phase.id" :key="phase.id" :title="phase.title">
    <PlaygroundCatalogExample
      v-for="example in phase.examples"
      :key="example.id"
      :example="{ id: example.id, title: example.title, description: example.description, source: example.source, wide }"
      :framed="example.framed"
      :preview="example.preview"
      :restore="example.restore"
    />
  </PlaygroundExampleSection>
</template>
