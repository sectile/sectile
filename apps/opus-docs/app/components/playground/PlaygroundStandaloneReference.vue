<script setup lang="ts">
const { component, guide, parts } = defineProps<{ component: string; guide: string; parts: readonly string[] }>();
const route = useRoute();
const slug = route.path.split("/").filter(Boolean).at(-1) ?? "";
const { data: reference } = await useAsyncData(`standalone-reference:${route.path}`, () =>
  import("~/data/standalone-page").then(({ standalonePageReference }) => standalonePageReference(slug, guide, parts) ?? null));
</script>

<template>
  <PlaygroundReference v-if="reference" :component v-bind="reference" />
</template>
