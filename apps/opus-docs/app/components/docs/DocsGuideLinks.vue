<script setup lang="ts">
import type { Component } from "vue";
import DocsGuideCard from "../guide-index/DocsGuideCard.vue";

defineProps<{ items: readonly {
  path: string;
  title: string;
  description: string;
  icon?: Component;
  logo?: string;
  anchors?: readonly string[];
}[] }>();

defineSlots<{ thumbnail?(props: { index: number }): unknown }>();
</script>

<template>
  <ul class="docs-guide-links" role="list">
    <li v-for="(item, index) in items" :key="item.path">
      <span v-for="anchor in item.anchors" :id="anchor" :key="anchor" class="docs-guide-links__anchor" aria-hidden="true" />
      <DocsGuideCard :path="item.path" :title="item.title" :description="item.description">
        <template v-if="$slots.thumbnail" #thumbnail><slot name="thumbnail" :index /></template>
        <template v-if="item.logo || item.icon" #icon>
          <img v-if="item.logo" :src="item.logo" alt="" width="16" height="16" />
          <component :is="item.icon" v-else />
        </template>
        <template #title>{{ item.title }}</template>
      </DocsGuideCard>
    </li>
  </ul>
</template>

<style scoped>
.docs-guide-links {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(13rem, 30%)), 1fr));
  gap: var(--ui-space-sm);
  margin: var(--ui-space-md) 0 0;
  padding: 0;
  list-style: none;
}

.docs-guide-links > li { min-inline-size: 0; }

.docs-guide-links__anchor {
  display: block;
  scroll-margin-block-start: calc(var(--playground-sticky-height) + var(--ui-space-lg));
}
</style>
