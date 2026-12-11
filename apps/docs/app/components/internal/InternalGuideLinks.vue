<script setup lang="ts">
import type { Component } from 'vue'
import InternalGuideCard from '../guide-index/InternalGuideCard.vue'

defineProps<{ items: readonly {
  path: string
  title: string
  description: string
  icon?: Component
  logo?: string
  anchors?: readonly string[]
}[] }>()

defineSlots<{ thumbnail?(props: { index: number }): unknown }>()
</script>

<template>
  <ul class="internal-guide-links" role="list">
    <li v-for="(item, index) in items" :key="item.path">
      <span v-for="anchor in item.anchors" :id="anchor" :key="anchor" class="internal-guide-links__anchor" aria-hidden="true" />
      <InternalGuideCard :path="item.path" :title="item.title" :description="item.description">
        <template v-if="$slots.thumbnail" #thumbnail><slot name="thumbnail" :index /></template>
        <template v-if="item.logo || item.icon" #icon>
          <img v-if="item.logo" :src="item.logo" alt="" width="16" height="16" />
          <component :is="item.icon" v-else />
        </template>
        <template #title>{{ item.title }}</template>
      </InternalGuideCard>
    </li>
  </ul>
</template>

<style scoped>
.internal-guide-links {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(13rem, 30%)), 1fr));
  gap: var(--opus-space-sm);
  margin: var(--opus-space-md) 0 0;
  padding: 0;
  list-style: none;
}

.internal-guide-links > li { min-inline-size: 0; }

.internal-guide-links__anchor {
  display: block;
  scroll-margin-block-start: calc(var(--internal-sticky-height) + var(--opus-space-lg));
}
</style>
