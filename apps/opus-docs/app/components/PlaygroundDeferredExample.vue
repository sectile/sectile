<script setup lang="ts">
import { provide, ref, watch, type Component } from "vue";
import type { ExampleRestore } from "~/composables/example-restoration";
import type { ExamplePresentation } from "~/utils/example-source-file";
import { playgroundExampleHeadingKey } from "~/utils/playground-primary-example";

const props = defineProps<{
  example: ExamplePresentation;
  load: () => Promise<Component>;
  framed?: boolean;
  restore?: ExampleRestore;
}>();

const nuxt = useNuxtApp();
const route = useRoute();
const renderedOnServer = import.meta.server || (nuxt.isHydrating && nuxt.payload.serverRendered);
const Content = defineLazyHydrationComponent("visible", () => import("./PlaygroundDeferredExampleContent.vue"));
const requested = ref(false);
const viewport = { rootMargin: "360px 0px" };
provide(playgroundExampleHeadingKey, props.example.id);

if (!renderedOnServer) {
  watch(() => [route.hash, route.query.code], ([hash, code]) => {
    if (hash === `#${props.example.id}` || code === props.example.id) requested.value = true;
  }, { immediate: true });
}
</script>

<template>
  <div class="playground-deferred-example">
    <PlaygroundExampleHeading :id="example.id" :title="example.title" :description="example.description" />
    <UIInView v-slot="{ hasEntered }" class="playground-deferred-example__content" :disabled="renderedOnServer"
      :root-margin="viewport.rootMargin" once fallback>
      <Content v-if="renderedOnServer || hasEntered || requested" v-bind="props" :hydrate-on-visible="viewport" />
    </UIInView>
  </div>
</template>

<style>
.playground-example-loading {
  min-block-size: 9rem;
}

.playground-deferred-example__content:empty {
  min-block-size: 9rem;
  margin-block: var(--ui-space-lg) 3rem;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
  background: var(--playground-demo-surface);
}
</style>
