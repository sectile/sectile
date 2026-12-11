<script setup lang="ts">
import { type ScrollState } from '@sectile/opus'

const guide = [
  { title: '전시 입장', detail: '1층 안내 데스크에서 입장권과 전시 지도를 받습니다.' },
  { title: '첫 번째 전시실', detail: '작품에 사용된 재료와 제작 과정을 살펴봅니다.' },
  { title: '두 번째 전시실', detail: '완성 작품을 제작 시기순으로 감상합니다.' },
  { title: '자료 열람실', detail: '전시에 소개된 작업 노트와 도록을 읽을 수 있습니다.' },
  { title: '관람 마무리', detail: '출구 앞에서 전시 엽서를 가져갈 수 있습니다.' },
]

function percent(state: ScrollState) {
  const maxOffset = state.scrollHeight - state.height
  return maxOffset > 0 ? Math.round(100 * state.y / maxOffset) : 0
}
</script>

<template>
  <UIScrollArea label="전시 관람 안내" class="scroll-guide">
    <template #header><div class="scroll-guide__header"><strong>전시 관람 안내</strong></div></template>
    <article class="scroll-guide__body">
      <section v-for="step in guide" :key="step.title">
        <h4>{{ step.title }}</h4>
        <p>{{ step.detail }}</p>
      </section>
    </article>
    <template #footer="{ state }">
      <div class="scroll-guide__footer">
        <UIProgress :value="percent(state)" label="읽기 진행률"
          :format-value="value => `${value}%`" show-value />
      </div>
    </template>
  </UIScrollArea>
</template>

<style scoped>
.scroll-guide { --opus-scroll-area-max-height: clamp(15rem, 50dvh, 20rem); inline-size: 100%; }
.scroll-guide__header, .scroll-guide__footer { padding: var(--opus-space-lg) clamp(var(--opus-space-lg), 3vw, 1.75rem); }
.scroll-guide__header { border-block-end: 1px solid var(--opus-color-divider); }
.scroll-guide__body { padding: var(--opus-space-xl) clamp(var(--opus-space-lg), 3vw, 1.75rem); }
.scroll-guide__body section + section { margin-block-start: var(--opus-space-xl); }
.scroll-guide__body h4 { margin: 0; }
.scroll-guide__body p { margin: var(--opus-space-xs) 0 0; color: var(--opus-color-text-muted); }
.scroll-guide__footer { border-block-start: 1px solid var(--opus-color-divider); }
</style>
