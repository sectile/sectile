<script setup lang="ts">
import { useTemplateRef } from "vue";
import type { GuidePreviewFraming } from "~/data/guide-preview-framing";
import type { GuidePreview } from "~/data/guide-previews";

const { preview, framing, fit = true } = defineProps<{
  preview?: GuidePreview;
  framing?: GuidePreviewFraming;
  fit?: boolean;
}>();
const Content = defineLazyHydrationComponent("never", () => import("./DocsGuideThumbnailContent.vue"));
const thumbnail = useTemplateRef<HTMLDivElement>("thumbnail");
if (fit) useGuideThumbnailFit(thumbnail);
</script>

<template>
  <div ref="thumbnail" class="docs-guide-thumbnail" :data-framing="framing ?? preview?.framing" aria-hidden="true" inert>
    <div class="docs-guide-thumbnail__frame">
      <div class="docs-guide-thumbnail__scene">
        <slot>
          <Content v-if="preview" :preview />
        </slot>
      </div>
    </div>
  </div>
</template>

<style scoped>
.docs-guide-thumbnail {
  position: relative;
  isolation: isolate;
  content-visibility: auto;
  min-block-size: 11rem;
  aspect-ratio: 1.7 / 1;
  overflow: clip;
  border-block-end: 1px solid var(--ui-color-divider);
  background: var(--ui-color-surface-muted);
  color: var(--ui-color-text);
}

.docs-guide-thumbnail:is([data-framing="layout"], [data-framing="showcase"]) {
  aspect-ratio: 1.8 / 1;
  background: var(--playground-demo-surface);
}

.docs-guide-thumbnail__frame {
  position: absolute;
  inset: var(--ui-space-md);
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
  min-inline-size: 0;
  min-block-size: 0;
}

.docs-guide-thumbnail__scene {
  position: absolute;
  top: 50%;
  left: 50%;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: var(--ui-space-sm);
  inline-size: calc(100% / 0.9);
  min-inline-size: 0;
  transform: translate(-50%, -50%) scale(var(--scene-scale, var(--initial-scene-scale, 0.9)));
}

.docs-guide-thumbnail__scene > :deep(*) { max-inline-size: 100%; }

.docs-guide-thumbnail[data-framing="wide"] .docs-guide-thumbnail__scene { justify-items: stretch; }

.docs-guide-thumbnail[data-framing="calendar"] .docs-guide-thumbnail__scene { --initial-scene-scale: 0.6; }

.docs-guide-thumbnail[data-framing="chart"] .docs-guide-thumbnail__scene {
  --ui-chart-plot-height: 7.5rem;

  justify-items: stretch;
}

.docs-guide-thumbnail:is([data-framing="layout"], [data-framing="showcase"]) .docs-guide-thumbnail__scene {
  --layout-preview-height: 480px;
  --initial-scene-scale: 0.36;

  inline-size: 848px;
  block-size: var(--layout-preview-height);
  justify-items: stretch;
  overflow: clip;
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
}

@supports (scale: calc(1px / 1px)) {
  .docs-guide-thumbnail[data-framing="calendar"] .docs-guide-thumbnail__scene {
    --initial-scene-scale: min(0.9, calc(100cqh / 320px));
  }

  .docs-guide-thumbnail:is([data-framing="layout"], [data-framing="showcase"]) .docs-guide-thumbnail__scene {
    --initial-scene-scale: min(0.9, calc(100cqw / 848px), calc(100cqh / 480px));
  }
}

.docs-guide-thumbnail[data-framing="showcase"] .docs-guide-thumbnail__scene {
  container-type: size;
  display: block;
}

</style>
