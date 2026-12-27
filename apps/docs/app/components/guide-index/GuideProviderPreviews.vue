<script setup lang="ts">
import { ArrowRight, CircleCheck, FileCheck2, MessageSquare } from '@lucide/vue'
import { defineTheme } from '@sectile/opus'
import { useId } from 'vue'
import GuidePreviewExamples from './GuidePreviewExamples.vue'

defineProps<{ slug: string }>()

const target = useId()
// The diagrams use the text and themes of each page's representative example.
const baseTheme = defineTheme({ colorScheme: 'light', tokens: { color: { accent: '#195a45', surface: '#eefbf6' } } })
const editorTheme = defineTheme({ tokens: { color: { accent: '#553390', surface: '#f8f2ff' } } })
</script>

<template>
  <GuidePreviewExamples :class="{ 'guide-provider-previews--wide': slug === 'app-provider' || slug === 'theme-provider' }">
    <div v-if="slug === 'app-provider'" class="guide-app-flow">
      <div class="guide-app-flow__request">
        <FileCheck2 aria-hidden="true" />
        <strong>정산 보고서 승인</strong>
      </div>
      <div class="guide-provider-tile guide-app-flow__step">
        <MessageSquare aria-hidden="true" />
        <div>
          <span class="guide-app-flow__label">공통 확인창</span>
          <span>정산 보고서를 승인할까요?</span>
        </div>
      </div>
      <div class="guide-provider-tile guide-app-flow__step guide-app-flow__step--success">
        <CircleCheck aria-hidden="true" />
        <div>
          <span class="guide-app-flow__label">보고서 알림</span>
          <span>정산 보고서를 승인했습니다.</span>
        </div>
      </div>
    </div>
    <UIHostProvider v-else-if="slug === 'host-provider'" :portal-target="`#${target}`">
      <div class="guide-host-diagram">
        <div class="guide-provider-tile guide-preview-example">
          <span class="guide-preview-label">원래 위치</span>
          <code>&lt;UIHostPortal&gt;</code>
        </div>
        <ArrowRight class="guide-host-arrow" aria-hidden="true" />
        <div :id="target" class="guide-provider-tile guide-preview-example">
          <span class="guide-preview-label">포털 대상</span>
          <UIHostPortal disabled><small>포털 대상으로 렌더링된 콘텐츠</small></UIHostPortal>
        </div>
      </div>
    </UIHostProvider>
    <UIThemeProvider v-else-if="slug === 'theme-provider'" :theme="baseTheme" class="guide-theme-grid">
      <div class="guide-provider-tile guide-theme-sample">
        <strong>기본 테마</strong>
        <UIButton size="sm">기본 범위</UIButton>
      </div>
      <UIThemeProvider :theme="editorTheme" class="guide-provider-tile guide-theme-sample">
        <strong>안쪽 테마</strong>
        <UIButton size="sm">포털 안의 조작부</UIButton>
      </UIThemeProvider>
    </UIThemeProvider>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-provider-previews--wide {
  --guide-preview-inline-size: min(29rem, calc(100cqw - 2 * var(--opus-space-lg)));
}

.guide-provider-tile {
  padding: var(--opus-space-sm);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface);
}

.guide-app-flow {
  display: grid;
  gap: clamp(var(--opus-space-lg), 8cqh, var(--opus-space-2xl));
  inline-size: min(100%, 25rem);
  justify-self: center;
}

.guide-app-flow__request,
.guide-app-flow__step {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--opus-space-lg);
  padding-inline: clamp(var(--opus-space-lg), 6cqw, var(--opus-space-2xl));
}

.guide-app-flow__step { padding-block: clamp(var(--opus-space-md), 6cqh, var(--opus-space-xl)); }
.guide-app-flow svg { inline-size: 1.125rem; block-size: 1.125rem; color: var(--opus-color-text-muted); }
.guide-app-flow__step > div { display: grid; gap: var(--opus-space-sm); }
.guide-app-flow__label { color: var(--opus-color-text-muted); font-size: var(--opus-font-size-body-sm); }
.guide-app-flow__step--success svg { color: var(--opus-color-success-ink); }

.guide-host-diagram {
  display: grid;
  gap: var(--opus-space-xs);
  align-items: center;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
}

.guide-host-arrow { inline-size: 1rem; color: var(--opus-color-text-muted); }

.guide-theme-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
  gap: clamp(var(--opus-space-lg), 7cqw, var(--opus-space-3xl));
}

.guide-theme-sample {
  display: grid;
  align-content: start;
  gap: var(--opus-space-xl);
  padding: clamp(var(--opus-space-lg), 6cqw, var(--opus-space-2xl));
  background: color-mix(in srgb, var(--opus-color-accent) 9%, var(--opus-color-surface));
}
</style>
