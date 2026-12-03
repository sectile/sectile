<script setup lang="ts">
import { computed, defineAsyncComponent, provide, ref, useTemplateRef, watch } from "vue";
import type { GuidePreview } from "~/data/guide-previews";
import { guideThumbnailKey } from "~/utils/guide-thumbnail";
import LayoutExamplePreview from "../examples/LayoutExamplePreview.vue";

const { preview } = defineProps<{ preview: GuidePreview }>();
const framedLayout = computed(() => preview.framing === "layout" || preview.framing === "showcase");
const failed = ref(false);
const Preview = defineAsyncComponent({
  loader: () => preview.load().then(module => module.default).catch(() => {
    failed.value = true;
    return { render: () => null };
  }),
  suspensible: false,
});

provide(guideThumbnailKey, true);

const fit = ref<number>();
const frame = useTemplateRef<HTMLDivElement>("frame");
const scene = useTemplateRef<HTMLDivElement>("scene");

watch([frame, scene], ([viewport, content], _, onCleanup) => {
  fit.value = undefined;
  if (!viewport || !content) return;

  const measure = () => {
    const width = framedLayout.value ? content.clientWidth : content.scrollWidth;
    const height = framedLayout.value ? content.clientHeight : content.scrollHeight;
    if (!width || !height) return;
    fit.value = Math.min(0.9, viewport.clientWidth / width, viewport.clientHeight / height);
  };

  const observer = new ResizeObserver(measure);
  observer.observe(viewport);
  observer.observe(content);
  measure();
  onCleanup(() => observer.disconnect());
}, { flush: "post" });
</script>

<template>
  <UIInView v-slot="{ inView }" class="docs-guide-thumbnail" :data-framing="preview.framing"
    :root-margin="framedLayout ? '180px 0px' : '360px 0px'"
    aria-hidden="true" inert>
    <div ref="frame" class="docs-guide-thumbnail__frame">
      <div v-if="(preview.eager || inView) && !failed" ref="scene" class="docs-guide-thumbnail__scene"
        :data-eager="preview.eager || undefined" :data-fit="fit !== undefined || undefined" :style="{ '--scene-scale': fit }">
        <LayoutExamplePreview v-if="preview.framing === 'layout'" :panels="preview.panels">
          <Preview v-bind="preview.previewProps" />
        </LayoutExamplePreview>
        <Preview v-else />
      </div>
      <small v-else-if="failed">미리 보기를 불러오지 못했습니다.</small>
    </div>
  </UIInView>
</template>

<style scoped>
.docs-guide-thumbnail {
  position: relative;
  isolation: isolate;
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
  transform: translate(-50%, -50%) scale(var(--scene-scale, 0.9));
}

.docs-guide-thumbnail__scene:not([data-eager], [data-fit]) { visibility: hidden; }
.docs-guide-thumbnail__scene > :deep(*) { max-inline-size: 100%; }

.docs-guide-thumbnail[data-framing="wide"] .docs-guide-thumbnail__scene { justify-items: stretch; }

.docs-guide-thumbnail[data-framing="chart"] .docs-guide-thumbnail__scene {
  --ui-chart-plot-height: 7.5rem;

  justify-items: stretch;
}

.docs-guide-thumbnail:is([data-framing="layout"], [data-framing="showcase"]) .docs-guide-thumbnail__scene {
  --layout-preview-height: 480px;

  inline-size: 848px;
  block-size: var(--layout-preview-height);
  justify-items: stretch;
  overflow: clip;
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
}

.docs-guide-thumbnail[data-framing="showcase"] .docs-guide-thumbnail__scene {
  container-type: size;
  display: block;
}

.docs-guide-thumbnail__frame > small { color: var(--ui-color-text-muted); }
</style>
