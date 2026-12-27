<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { GuidePreviewFraming } from '~/data/guide-preview-framing'
import type { GuidePreview } from '~/data/guide-previews'

const { preview, framing, fit = true } = defineProps<{
  preview?: GuidePreview
  framing?: GuidePreviewFraming
  fit?: boolean
}>()
const Content = defineLazyHydrationComponent('never', () => import('./InternalGuideThumbnailContent.vue'))
const thumbnail = useTemplateRef<HTMLDivElement>('thumbnail')
if (fit) useGuideThumbnailFit(thumbnail)
</script>

<template>
  <div ref="thumbnail" class="internal-guide-thumbnail" :data-framing="framing ?? preview?.framing" aria-hidden="true" inert>
    <div class="internal-guide-thumbnail__frame">
      <div class="internal-guide-thumbnail__scene">
        <slot>
          <Content v-if="preview" :preview />
        </slot>
      </div>
    </div>
  </div>
</template>

<style scoped>
.internal-guide-thumbnail {
  position: relative;
  isolation: isolate;
  content-visibility: auto;
  min-block-size: 10rem;
  aspect-ratio: 1.7 / 1;
  overflow: clip;
  border-block-end: 1px solid var(--opus-color-divider);
  background: var(--internal-demo-surface);
  color: var(--opus-color-text);
  /* A preview shows a part of an app, whose text has the size of the theme and not that of this document. */
  font-size: var(--opus-font-size-body);
}

.internal-guide-thumbnail:is([data-framing="layout"], [data-framing="showcase"]) {
  aspect-ratio: 1.8 / 1;
}

.internal-guide-thumbnail__frame {
  position: absolute;
  inset: var(--opus-space-md);
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
  min-inline-size: 0;
  min-block-size: 0;
}

.internal-guide-thumbnail__scene {
  position: absolute;
  top: 50%;
  left: 50%;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: var(--opus-space-sm);
  inline-size: calc(100% / 0.9);
  min-inline-size: 0;
  transform: translate(-50%, -50%) scale(var(--scene-scale, var(--initial-scene-scale, 0.9)));
}

.internal-guide-thumbnail__scene > :deep(*) { max-inline-size: 100%; }

.internal-guide-thumbnail:is([data-framing="wide"], [data-framing="chart"]) .internal-guide-thumbnail__scene { justify-items: stretch; }

.internal-guide-thumbnail[data-framing="calendar"] .internal-guide-thumbnail__scene { --initial-scene-scale: 0.6; }

.internal-guide-thumbnail:is([data-framing="layout"], [data-framing="showcase"]) .internal-guide-thumbnail__scene {
  --layout-preview-height: 480px;
  --initial-scene-scale: 0.36;

  inline-size: 848px;
  block-size: var(--layout-preview-height);
  justify-items: stretch;
  overflow: clip;
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface);
  box-shadow: var(--opus-shadow-elevated);
}

@supports (scale: calc(1px / 1px)) {
  .internal-guide-thumbnail[data-framing="calendar"] .internal-guide-thumbnail__scene {
    --initial-scene-scale: min(0.9, calc(100cqh / 320px));
  }

  .internal-guide-thumbnail:is([data-framing="layout"], [data-framing="showcase"]) .internal-guide-thumbnail__scene {
    --initial-scene-scale: min(0.9, calc(100cqw / 848px), calc(100cqh / 480px));
  }
}

.internal-guide-thumbnail[data-framing="showcase"] .internal-guide-thumbnail__scene {
  container-type: size;
  display: block;
}

</style>
