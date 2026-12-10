<script setup lang="ts">
import { ArrowLeft } from "@lucide/vue";
import { defineAsyncComponent } from "vue";
import DocsAppWindow from "~/components/docs/DocsAppWindow.vue";
import { showcaseApps } from "~/data/showcase-apps";

definePageMeta({ layoutPreview: true, key: route => route.path });

const route = useRoute();
const app = showcaseApps.find(item => item.id === route.params.app);
if (!app) throw createError({ statusCode: 404, statusMessage: "Showcase app not found" });

const Showcase = defineAsyncComponent(app.load);
useSeoMeta({ title: `${app.title} | Connextable UI`, description: app.description });
</script>

<template>
  <div class="showcase-page">
    <header class="showcase-page__header">
      <UIAnchor to="/showcase" :icon="ArrowLeft">쇼케이스</UIAnchor>
      <span>샘플 데이터</span>
    </header>
    <DocsAppWindow :label="app.title">
      <Showcase />
    </DocsAppWindow>
  </div>
</template>

<style scoped>
.showcase-page {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  block-size: 100dvh;
  background: var(--playground-document-surface);
}

.showcase-page__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-xs) var(--ui-space-lg);
  border-block-end: 1px solid var(--ui-color-divider);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

</style>
