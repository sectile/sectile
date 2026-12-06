<script setup lang="ts">
import { computed, useTemplateRef } from "vue";

const chapters = [
  { id: "request", title: "요청 접수", text: "변경 요청과 검토 기한을 기록합니다." },
  { id: "review", title: "담당자 검토", text: "변경 범위와 필요한 검증을 확인합니다." },
  { id: "approval", title: "승인과 반영", text: "승인 후 변경사항을 반영하고 결과를 공유합니다." },
];
const viewport = useTemplateRef<HTMLElement>("viewport");
const headings = useTemplateRef<HTMLElement[]>("heading");
const sections = computed(() => chapters.flatMap(chapter => {
  const element = headings.value?.find(heading => heading.dataset.chapter === chapter.id);
  return element ? [{ id: chapter.id, element }] : [];
}));
</script>

<template>
  <UIScrollSpy :root="viewport" :sections="sections" v-slot="{ activeId, scrollToSection }">
    <div class="review-guide">
      <nav class="review-guide__outline" aria-label="변경 절차 목차">
        <span>이 문서에서</span>
        <UIButton v-for="chapter in chapters" :key="chapter.id" size="sm"
          :variant="(activeId ?? chapters[0]?.id) === chapter.id ? 'soft' : 'ghost'"
          :aria-current="(activeId ?? chapters[0]?.id) === chapter.id ? 'location' : undefined"
          @click="scrollToSection(chapter.id, { focus: true })">{{ chapter.title }}</UIButton>
      </nav>
      <div ref="viewport" class="review-guide__content" role="region" aria-label="변경 절차" tabindex="0">
        <section v-for="chapter in chapters" :key="chapter.id">
          <h4 ref="heading" :data-chapter="chapter.id" tabindex="-1">{{ chapter.title }}</h4>
          <p>{{ chapter.text }}</p>
        </section>
      </div>
    </div>
  </UIScrollSpy>
</template>

<style scoped>
.review-guide {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  inline-size: min(100%, 30rem);
  overflow: clip;
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface);
}

.review-guide__outline {
  display: grid;
  align-content: start;
  gap: var(--ui-space-2xs);
  padding: var(--ui-space-sm);
  border-inline-end: var(--ui-frame-border-width) solid var(--ui-color-divider);
}

.review-guide__outline > span {
  margin-block-end: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.review-guide__outline > * { min-inline-size: 0; }

.review-guide__content {
  block-size: 12rem;
  overflow: auto;
  scrollbar-gutter: stable;
}

.review-guide__content section {
  min-block-size: 7.5rem;
  padding: var(--ui-space-sm);
  border-block-end: var(--ui-frame-border-width) solid var(--ui-color-divider);
}
.review-guide__content h4,
.review-guide__content p { margin: 0; }
.review-guide__content p { margin-block-start: var(--ui-space-xs); }
</style>
