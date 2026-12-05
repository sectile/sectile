<script setup lang="ts">
import { defineAsyncComponent, hydrateOnVisible, provide, type Component } from "vue";
import type { ExampleRestore } from "~/composables/example-restoration";
import type { ExamplePresentation } from "~/utils/example-source-file";
import { playgroundExampleHeadingKey } from "~/utils/playground-primary-example";
import PlaygroundDeferredExampleContent from "./PlaygroundDeferredExampleContent.vue";

const props = defineProps<{
  example: ExamplePresentation;
  load: () => Promise<Component>;
  framed?: boolean;
  restore?: ExampleRestore;
  omitFromOutline?: boolean;
  viewportMargin?: string;
}>();

const route = useRoute();
const hydrateNearViewport = hydrateOnVisible({ rootMargin: props.viewportMargin ?? "360px 0px" });
const Content = defineAsyncComponent({
  loader: () => Promise.resolve(PlaygroundDeferredExampleContent),
  hydrate(hydrate, forEachElement) {
    if (route.hash === "#" + props.example.id || route.query.code === props.example.id) {
      hydrate();
      return;
    }
    return hydrateNearViewport(hydrate, forEachElement);
  },
});

provide(playgroundExampleHeadingKey, props.example.id);
</script>

<template>
  <div class="playground-deferred-example">
    <PlaygroundExampleHeading :id="example.id" :title="example.title" :description="example.description" :omit-from-outline />
    <Content :example :load :framed :restore />
  </div>
</template>
