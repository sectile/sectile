<script setup lang="ts">
import { ArrowLeft, Code2 } from "@lucide/vue";
import { defineAsyncComponent } from "vue";
import DocsAppWindow from "~/components/DocsAppWindow.vue";
import LayoutExamplePreview from "~/components/examples/LayoutExamplePreview.vue";
import { layoutExamples } from "~/data/layout-examples";

definePageMeta({ layoutPreview: true, key: route => route.path });

const route = useRoute();
const example = layoutExamples.find(item => item.id === route.params.example);
if (!example) throw createError({ statusCode: 404, statusMessage: "Layout example not found" });

const Preview = defineAsyncComponent(example.load);
const guide = `/components/${example.layout}`;
useSeoMeta({ title: `${example.title} | Connextable UI`, description: example.summary });
</script>

<template>
  <main class="layout-preview-page">
    <header class="layout-preview-page__header">
      <UIAnchor :to="{ path: guide, hash: '#usage' }" :icon="ArrowLeft">예제 목록</UIAnchor>
      <h1>{{ example.title }}</h1>
      <UIAnchor :to="{ path: guide, query: { code: example.id }, hash: `#${example.id}` }" :icon="Code2">예제 코드</UIAnchor>
    </header>
    <DocsAppWindow :label="example.title">
      <LayoutExamplePreview class="layout-preview-page__example" :panels="example.panels">
        <Preview v-bind="example.previewProps" />
      </LayoutExamplePreview>
    </DocsAppWindow>
  </main>
</template>

<style scoped>
.layout-preview-page {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  block-size: 100dvh;
  background: var(--playground-document-surface);
}

.layout-preview-page__header {
  display: grid;
  grid-template-columns: 1fr minmax(0, auto) 1fr;
  align-items: center;
  gap: var(--ui-space-sm) var(--ui-space-md);
  padding: var(--ui-space-sm) var(--ui-space-lg);
  border-block-end: 1px solid var(--ui-color-divider);
}

.layout-preview-page__header a { justify-self: start; }
.layout-preview-page__header a:last-child { justify-self: end; }
.layout-preview-page__header h1 { margin: 0; font-size: var(--ui-font-size-body); font-weight: 650; }

.layout-preview-page__example {
  --layout-preview-height: 100cqb;
  --poster-max-width: min(44rem, 100cqb);
}

.layout-preview-page__example > :deep(:is(.ui-workspace, .ui-dashboard, .dashboard-project-layout)) {
  border-color: transparent;
  border-radius: 0;
}

.layout-preview-page__example > :deep(.ui-workspace) { block-size: var(--layout-preview-height); }
.layout-preview-page__example :deep(.poster-stage) { min-block-size: 100%; }

@media (width <= 30rem) {
  .layout-preview-page__header { grid-template-columns: 1fr 1fr; }
  .layout-preview-page__header h1 { grid-column: 1 / -1; grid-row: 2; }
  .layout-preview-page__header a:last-child { grid-column: 2; grid-row: 1; }
}
</style>
