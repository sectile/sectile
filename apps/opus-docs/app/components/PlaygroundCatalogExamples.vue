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

const phases = arrangeCatalogExamples(examples, groups).map(phase => ({
  ...phase,
  examples: phase.examples.map(example => {
    const path = `./catalog/examples/${example.id}.vue`;
    const sourcePath = `./catalog/${catalogExampleSourcePath(`examples/${example.id}.vue`, example.sourceFile)}`;
    return { ...example, load: previews[path]!, source: sources[sourcePath]! };
  }),
}));
</script>

<template>
  <PlaygroundExampleSection v-for="phase in phases" :id="phase.id" :key="phase.id" :title="phase.title">
    <PlaygroundDeferredExample
      v-for="example in phase.examples"
      :key="example.id"
      :example="{ id: example.id, title: example.title, description: example.description, source: example.source, wide }"
      :framed="example.framed"
      :load="example.load"
      :restore="example.restore"
    />
  </PlaygroundExampleSection>
</template>
