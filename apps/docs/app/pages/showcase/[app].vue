<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { defineAsyncComponent } from 'vue'
import InternalAppWindow from '~/components/internal/InternalAppWindow.vue'
import { showcaseApps } from '~/data/showcase-apps'

definePageMeta({ layoutPreview: true, key: route => route.path })

const route = useRoute()
const app = showcaseApps.find(item => item.id === route.params.app)
if (!app) throw createError({ statusCode: 404, statusMessage: 'Showcase app not found' })

const Showcase = defineAsyncComponent(app.load)
useSeoMeta({ title: `${app.title} | Sectile Opus`, description: app.description })
</script>

<template>
  <div class="showcase-page">
    <header class="showcase-page__header">
      <UIAnchor to="/showcase" :icon="ArrowLeft">쇼케이스</UIAnchor>
      <span>샘플 데이터</span>
    </header>
    <InternalAppWindow :label="app.title">
      <Showcase />
    </InternalAppWindow>
  </div>
</template>

<style scoped>
.showcase-page {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  block-size: 100dvh;
  background: var(--internal-document-surface);
}

.showcase-page__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--opus-space-sm);
  padding: var(--opus-space-xs) var(--opus-space-lg);
  border-block-end: 1px solid var(--opus-color-divider);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

</style>
