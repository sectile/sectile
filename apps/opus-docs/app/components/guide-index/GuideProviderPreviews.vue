<script setup lang="ts">
import { ArrowRight, FileCheck2 } from "@lucide/vue";
import { defineTheme } from "@connextable/ui";
import { useId } from "vue";
import GuidePreviewExamples from "./GuidePreviewExamples.vue";

defineProps<{ slug: string }>();

const target = useId();
const themes = [
  { label: "운영 화면", theme: defineTheme({ tokens: { "color-accent": "#195a45", "color-on-accent": "#fff" } }) },
  { label: "편집 화면", theme: defineTheme({ tokens: { "color-accent": "#553390", "color-on-accent": "#fff" } }) },
];
</script>

<template>
  <GuidePreviewExamples>
    <UIAppProvider v-if="slug === 'app-provider'" :toast="{ provider: { hotkey: false } }">
      <div class="guide-provider-tile guide-preview-example">
        <div class="guide-preview-row">
          <strong>11월 정산 보고서</strong>
          <UIBadge tone="warning" dot>승인 대기</UIBadge>
        </div>
        <span class="guide-preview-label">온라인 스토어 주문 128건</span>
        <div class="guide-preview-row guide-provider-actions">
          <UIButton size="sm" variant="outline">미리 보기</UIButton>
          <UIButton size="sm" :icon="FileCheck2">승인</UIButton>
        </div>
      </div>
    </UIAppProvider>
    <UIHostProvider v-else-if="slug === 'host-provider'" :portal-target="`#${target}`">
      <div class="guide-host-diagram">
        <div class="guide-provider-tile guide-preview-example">
          <span class="guide-preview-label">원래 위치</span>
          <UIButton size="sm" variant="outline">알림 열기</UIButton>
        </div>
        <ArrowRight class="guide-host-arrow" aria-hidden="true" />
        <div :id="target" class="guide-provider-tile guide-preview-example">
          <span class="guide-preview-label">포털 대상</span>
          <UIHostPortal disabled><UIBadge tone="success" dot>업데이트 완료</UIBadge></UIHostPortal>
        </div>
      </div>
    </UIHostProvider>
    <div v-else-if="slug === 'theme-provider'" class="guide-theme-grid">
      <UIThemeProvider v-for="item in themes" :key="item.label" :theme="item.theme" class="guide-provider-tile guide-preview-example">
        <span class="guide-preview-label">{{ item.label }}</span>
        <UIButton size="sm">변경 저장</UIButton>
        <UIBadge tone="accent">선택됨</UIBadge>
      </UIThemeProvider>
    </div>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-provider-tile {
  padding: var(--ui-space-sm);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.guide-provider-actions { --guide-preview-row-align: flex-end; }

.guide-host-diagram,
.guide-theme-grid {
  display: grid;
  gap: var(--ui-space-xs);
  align-items: center;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}

.guide-host-diagram { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); }
.guide-host-arrow { inline-size: 1rem; color: var(--ui-color-text-muted); }
.guide-theme-grid .guide-provider-tile { justify-items: start; }
</style>
