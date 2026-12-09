<script setup lang="ts">
import { provide, shallowRef } from "vue";
import { catalogBySlug } from "~/data/catalog";
import { standaloneReference } from "~/data/standalone-references";
import { playgroundPrimaryExampleKey } from "~/utils/playground-primary-example";

const route = useRoute();
const isComponentGuide = route.path.startsWith("/components/");
const catalogPage = route.name === "components-name" ? catalogBySlug.get(String(route.params.name)) : undefined;
const title = catalogPage?.title ?? route.meta.title;
const visualStates = isComponentGuide && Boolean(title) && catalogPage?.visualStates !== false && route.meta.visualStates !== false;
const reference = isComponentGuide && !catalogPage && !route.meta.rendersComponentReference
  ? standaloneReference(route.path.split("/").filter(Boolean).at(-1) ?? "", route.meta.componentParts ?? [])
  : undefined;
const id = shallowRef<string>();
const examples = new Set<string>();

provide(playgroundPrimaryExampleKey, {
  id,
  visualStates,
  register(exampleId) {
    examples.add(exampleId);
    id.value ??= exampleId;
    return () => {
      examples.delete(exampleId);
      if (id.value === exampleId) id.value = examples.values().next().value;
    };
  },
});
</script>

<template>
  <slot />
  <PlaygroundReference v-if="reference && typeof title === 'string'" :component="title" v-bind="reference" />
</template>
