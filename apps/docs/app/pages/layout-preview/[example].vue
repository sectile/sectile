<script setup lang="ts">
import { ArrowLeft, Code2 } from '@lucide/vue'
import { defineAsyncComponent } from 'vue'
import InternalAppWindow from '~/components/internal/InternalAppWindow.vue'
import LayoutExamplePreview from '~/components/examples/LayoutExamplePreview.vue'
import { layoutExampleById, type LayoutExample } from '~/data/layout-examples'

definePageMeta({ layoutPreview: true, key: route => route.path })

const route = useRoute()
const example = layoutExampleById.get(String(route.params.example))
if (!example) throw createError({ statusCode: 404, statusMessage: 'Layout example not found' })

const Preview = defineAsyncComponent(example.load)
const guide = `/components/${example.layout}`
// The section of each layout guide that holds its gallery of full-screen examples.
const gallerySection = { dashboard: 'examples', workspace: 'usage' } as const satisfies Record<LayoutExample['layout'], string>
useSeoMeta({ title: `${example.title} | Sectile Opus`, description: example.summary })
</script>

<template>
  <main class="layout-preview-page">
    <header class="layout-preview-page__header">
      <UIAnchor :to="{ path: guide, hash: `#${gallerySection[example.layout]}` }" :icon="ArrowLeft">예제 목록</UIAnchor>
      <h1>{{ example.title }}</h1>
      <UIAnchor :to="{ path: guide, query: { code: example.id }, hash: `#${example.id}` }" :icon="Code2">예제 코드</UIAnchor>
    </header>
    <InternalAppWindow :label="example.title">
      <LayoutExamplePreview class="layout-preview-page__example">
        <Preview v-bind="example.previewProps" />
      </LayoutExamplePreview>
    </InternalAppWindow>
  </main>
</template>

<style scoped>
.layout-preview-page {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  block-size: 100dvh;
  background: var(--internal-document-surface);
}

.layout-preview-page__header {
  display: grid;
  grid-template-columns: 1fr minmax(0, auto) 1fr;
  align-items: center;
  gap: var(--opus-space-sm) var(--opus-space-md);
  padding: var(--opus-space-sm) var(--opus-space-lg);
  border-block-end: 1px solid var(--opus-color-divider);
}

.layout-preview-page__header a { justify-self: start; }
.layout-preview-page__header a:last-child { justify-self: end; }
.layout-preview-page__header h1 { margin: 0; font-size: var(--opus-font-size-body); font-weight: 650; }

.layout-preview-page__example {
  --layout-preview-height: 100cqb;
  --poster-max-width: min(44rem, 100cqb);
}

.layout-preview-page__example :deep(.poster-stage) { min-block-size: 100%; }

@media (width <= 30rem) {
  .layout-preview-page__header { grid-template-columns: 1fr 1fr; }
  .layout-preview-page__header h1 { grid-column: 1 / -1; grid-row: 2; }
  .layout-preview-page__header a:last-child { grid-column: 2; grid-row: 1; }
}
</style>
