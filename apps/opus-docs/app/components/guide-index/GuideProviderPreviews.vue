<script setup lang="ts">
import { ArrowRight, CircleCheck, FileCheck2, MessageSquare } from "@lucide/vue";
import { defineTheme } from "@connextable/ui";
import { useId } from "vue";
import GuidePreviewExamples from "./GuidePreviewExamples.vue";

defineProps<{ slug: string }>();

const target = useId();
const baseTheme = defineTheme({ tokens: { "color-accent": "#195a45", "color-on-accent": "#fff" } });
const editorTheme = defineTheme({ tokens: { "color-accent": "#553390" } });
</script>

<template>
  <GuidePreviewExamples :class="{ 'guide-provider-previews--wide': slug === 'app-provider' || slug === 'theme-provider' }">
    <div v-if="slug === 'app-provider'" class="guide-app-flow">
      <div class="guide-app-flow__request">
        <FileCheck2 aria-hidden="true" />
        <strong>하위 화면에서 보고서 승인 요청</strong>
      </div>
      <div class="guide-provider-tile guide-app-flow__step">
        <MessageSquare aria-hidden="true" />
        <div>
          <span class="guide-app-flow__label">공통 확인창</span>
          <span>보고서를 승인할까요?</span>
        </div>
      </div>
      <div class="guide-provider-tile guide-app-flow__step guide-app-flow__step--success">
        <CircleCheck aria-hidden="true" />
        <div>
          <span class="guide-app-flow__label">완료 알림</span>
          <span>보고서를 승인했습니다.</span>
        </div>
      </div>
    </div>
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
    <UIThemeProvider v-else-if="slug === 'theme-provider'" :theme="baseTheme" class="guide-theme-grid">
      <div class="guide-provider-tile guide-theme-sample">
        <strong>기본 테마</strong>
        <UIButton size="sm">변경 저장</UIButton>
      </div>
      <UIThemeProvider :theme="editorTheme" class="guide-provider-tile guide-theme-sample">
        <strong>하위 테마</strong>
        <UIButton size="sm">변경 저장</UIButton>
      </UIThemeProvider>
    </UIThemeProvider>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-provider-previews--wide {
  --guide-preview-inline-size: min(29rem, calc(100cqw - 2 * var(--ui-space-lg)));
}

.guide-provider-tile {
  padding: var(--ui-space-sm);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.guide-app-flow {
  display: grid;
  gap: clamp(var(--ui-space-lg), 8cqh, var(--ui-space-2xl));
  inline-size: min(100%, 25rem);
  justify-self: center;
}

.guide-app-flow__request,
.guide-app-flow__step {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--ui-space-lg);
  padding-inline: clamp(var(--ui-space-lg), 6cqw, var(--ui-space-2xl));
}

.guide-app-flow__step { padding-block: clamp(var(--ui-space-md), 6cqh, var(--ui-space-xl)); }
.guide-app-flow svg { inline-size: 1.125rem; block-size: 1.125rem; color: var(--ui-color-text-muted); }
.guide-app-flow__step > div { display: grid; gap: var(--ui-space-sm); }
.guide-app-flow__label { color: var(--ui-color-text-muted); font-size: var(--ui-font-size-body-sm); }
.guide-app-flow__step--success svg { color: var(--ui-color-success); }

.guide-host-diagram {
  display: grid;
  gap: var(--ui-space-xs);
  align-items: center;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
}

.guide-host-arrow { inline-size: 1rem; color: var(--ui-color-text-muted); }

.guide-theme-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
  gap: clamp(var(--ui-space-lg), 7cqw, var(--ui-space-3xl));
}

.guide-theme-sample {
  display: grid;
  align-content: start;
  gap: var(--ui-space-xl);
  padding: clamp(var(--ui-space-lg), 6cqw, var(--ui-space-2xl));
  background: color-mix(in srgb, var(--ui-color-accent) 9%, var(--ui-color-surface));
}
</style>
