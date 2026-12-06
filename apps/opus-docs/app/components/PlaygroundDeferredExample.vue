<script setup lang="ts">
import { defineAsyncComponent, provide, watch, type Component } from "vue";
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
}>();

const route = useRoute();
const nuxt = useNuxtApp();
const defer = import.meta.client && nuxt.isHydrating && nuxt.payload.serverRendered;
let activate = () => {};
const ready = defer ? new Promise<void>(resolve => { activate = () => resolve(); }) : Promise.resolve();

// Gate the loader itself so an early Vue update cannot load the preview before it is near the viewport.
const Content = defineAsyncComponent({
  loader: async () => {
    await ready;
    return PlaygroundDeferredExampleContent;
  },
  suspensible: !defer,
});

if (defer) watch(() => route.hash === `#${props.example.id}` || route.query.code === props.example.id, requested => {
  if (requested) activate();
}, { immediate: true });

provide(playgroundExampleHeadingKey, props.example.id);
</script>

<template>
  <UIInView class="playground-deferred-example" :disabled="!defer" root-margin="360px 0px" once fallback
    @enter="activate" @focusin="activate">
    <PlaygroundExampleHeading :id="example.id" :title="example.title" :description="example.description" :omit-from-outline />
    <Content :example :load :framed :restore />
  </UIInView>
</template>
