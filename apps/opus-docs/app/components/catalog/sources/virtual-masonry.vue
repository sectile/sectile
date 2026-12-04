<script lang="ts">
export const cardCount = 1000;
</script>

<script setup lang="ts">
const notes = [
  { title: "접근성 검토", text: "로그인 폼을 키보드만으로 탐색하고 오류가 난 필드로 포커스가 이동하는지 확인했다." },
  { title: "사용자 인터뷰", text: "참가자 세 명이 검색 필터를 찾기 어려워했다. 필터를 펼친 뒤 닫으면 입력한 값이 유지되는지 물었다. 다음 테스트에서는 선택한 조건을 목록 위에 표시해 본다." },
  { title: "채널 비교", text: "모바일과 데스크톱의 버튼 크기를 비교했다." },
  { title: "시안 검토", text: "상태를 구분할 수 있도록 이름과 색을 함께 표시한다. 배경이 밝아지는 경우에도 보조 텍스트의 대비를 확인한다." },
];

const cards = Array.from({ length: cardCount }, (_, index) => ({ id: index + 1, ...notes[index % notes.length]! }));
</script>

<template>
  <div class="example-surface">
    <UIVirtualMasonry
      :items="cards"
      :get-i-d="(card: typeof cards[number]) => card.id"
      :initial-viewport="{ x: 0, y: 0, width: 360, height: 272 }"
      :min-lane-size="174" :max-lanes="4" :lane-gap="8"
      :item-gap="8"
      role="region"
      tabindex="0"
      aria-label="가상 메이슨리"
    >
      <template #item="{ value: card }">
        <article>
          <span class="example-label">
            <span class="example-label__text">
              <strong>{{ card.title }}</strong>
              <span class="example-label__detail">{{ `메모 ${card.id}` }}</span>
            </span>
          </span>
          <p class="note-text">{{ card.text }}</p>
        </article>
      </template>
    </UIVirtualMasonry>
  </div>
</template>

<style scoped>
.note-text {
  margin: var(--ui-space-sm) 0 0;
  color: var(--ui-color-text-muted);
}
</style>

<style scoped>
.example-label {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
}

.example-label__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  inline-size: 1.75rem;
  aspect-ratio: 1;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
}

.example-label__icon > svg {
  inline-size: 1rem;
  block-size: 1rem;
  stroke-width: 2;
}

.example-label__text {
  display: grid;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

:where(.example-label strong, .example-label__name) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}
</style>

<style scoped>
.example-surface {
  --example-surface-padding: var(--ui-space-sm);
  --example-surface-radius: var(--ui-radius-lg);
  --example-inner-radius: max(0px, calc(var(--example-surface-radius) - 1px - var(--example-surface-padding)));
  --ui-tabular-radius: var(--example-inner-radius);
  --ui-virtual-radius: var(--example-inner-radius);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--ui-color-surface-readonly);
}

.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  min-block-size: var(--ui-control-height-small);
  padding-inline: var(--ui-space-xs);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__bar > output {
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
