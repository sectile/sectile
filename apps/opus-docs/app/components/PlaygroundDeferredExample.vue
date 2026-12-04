<script setup lang="ts">
import { provide, type Component } from "vue";
import type { ExampleRestore } from "~/composables/example-restoration";
import type { ExamplePresentation } from "~/utils/example-source-file";
import { playgroundExampleHeadingKey } from "~/utils/playground-primary-example";

const props = defineProps<{
  example: ExamplePresentation;
  load: () => Promise<Component>;
  framed?: boolean;
  restore?: ExampleRestore;
}>();

// Mount the full layout during navigation. Visibility delays hydration of the
// existing HTML on a direct load.
const Content = defineLazyHydrationComponent("visible", () => import("./PlaygroundDeferredExampleContent.vue"));
const viewport = { rootMargin: "360px 0px" };
provide(playgroundExampleHeadingKey, props.example.id);
</script>

<template>
  <div class="playground-deferred-example">
    <PlaygroundExampleHeading :id="example.id" :title="example.title" :description="example.description" />
    <Content v-bind="props" :hydrate-on-visible="viewport" />
  </div>
</template>
