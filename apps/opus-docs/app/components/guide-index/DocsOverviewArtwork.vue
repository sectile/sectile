<script setup lang="ts">
import { Bell, Check, Search } from "@lucide/vue";
import { docsAppearanceOptions } from "~/data/docs-appearance";
import { showcaseApps } from "~/data/showcase-apps";
import DocsGuideThumbnailContent from "./DocsGuideThumbnailContent.vue";

defineProps<{ scene: "foundation" | "components" | "showcase" }>();

const apps = showcaseApps.filter(({ id }) => id === "orders" || id === "studio");
const sortOptions = [{ value: "updated", label: "최근 수정순" }, { value: "name", label: "이름순" }];
</script>

<template>
  <div class="docs-overview-artwork" :data-scene="scene" aria-hidden="true" inert>
    <template v-if="scene === 'showcase'">
      <div v-for="app in apps" :key="app.id" class="docs-overview-artwork__window" :data-preview="app.id">
        <DocsGuideThumbnailContent :preview="{ load: app.load, framing: 'showcase' }" />
      </div>
    </template>
    <div v-else class="docs-overview-artwork__controls">
      <template v-if="scene === 'foundation'">
        <UIToggleGroup size="sm" label="밀도" :options="docsAppearanceOptions.density" :model-value="['default']" :multiple="false" />
        <UISwitch class="docs-overview-artwork__switch" variant="card" size="sm" :model-value="true" :icon="Bell" label="알림 받기" />
        <UIButton :icon="Check" size="sm">변경 저장</UIButton>
      </template>
      <template v-else>
        <UIInput class="docs-overview-artwork__search" size="sm" :icon="Search" label="문서 검색" placeholder="문서 검색" />
        <UISelect label="문서 정렬" :options="sortOptions" model-value="updated" size="sm" />
        <UICheckbox :model-value="true" size="sm" label="내 문서만" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.docs-overview-artwork {
  position: absolute;
  z-index: -1;
  inset: auto 0 0;
  block-size: var(--overview-artwork-height);
  overflow: clip;
  pointer-events: none;
}

.docs-overview-artwork__controls {
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-content: center;
  gap: var(--ui-space-sm) clamp(var(--ui-space-sm), 2.2cqi, 1.5rem);
  block-size: 100%;
  padding: 0 var(--overview-feature-padding) var(--ui-space-md);
}

.docs-overview-artwork__controls > .docs-overview-artwork__switch {
  flex: none;
  inline-size: max-content;
  padding-block: 0;
  white-space: nowrap;
}

.docs-overview-artwork__search {
  flex: 0 1 21rem;
  min-inline-size: min(12rem, 100%);
}

.docs-overview-artwork[data-scene="showcase"] {
  mask-image: linear-gradient(to bottom, #000 70%, transparent);
}

.docs-overview-artwork__window {
  position: absolute;
  inset-block-start: var(--ui-space-xs);
  inset-inline-start: var(--overview-feature-padding);
  inline-size: 46rem;
  block-size: 26rem;
  container-type: size;
  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
  transform: scale(var(--preview-scale));
  transform-origin: top left;
}

.docs-overview-artwork__window[data-preview="orders"] {
  --preview-scale: 0.27;

  opacity: 0.67;
}

.docs-overview-artwork__window[data-preview="studio"] {
  --preview-scale: 0.32;

  inset-block-start: var(--ui-space-md);
  inset-inline-start: 36%;
}

@container docs-overview (inline-size >= 40rem) {
  .docs-overview-artwork__window[data-preview="orders"] { --preview-scale: 0.44; }

  .docs-overview-artwork__window[data-preview="studio"] {
    --preview-scale: 0.5;

    inset-inline-start: clamp(16rem, 27cqi, 19rem);
  }
}
</style>
