<script lang="ts">
export const cardCount = 1000
</script>

<script setup lang="ts">
const notes = [
  { title: '접근성 검토', text: '로그인 폼을 키보드만으로 탐색하고 오류가 난 필드로 포커스가 이동하는지 확인했다.' },
  { title: '사용자 인터뷰', text: '참가자 세 명이 검색 필터를 찾기 어려워했다. 필터를 펼친 뒤 닫으면 입력한 값이 유지되는지 물었다. 다음 테스트에서는 선택한 조건을 목록 위에 표시해 본다.' },
  { title: '채널 비교', text: '모바일과 데스크톱의 버튼 크기를 비교했다.' },
  { title: '시안 검토', text: '상태를 구분할 수 있도록 이름과 색을 함께 표시한다. 배경이 밝아지는 경우에도 보조 텍스트의 대비를 확인한다.' },
]

const researchers = ['김서연', '이준호', '박지민']

// Research notes, five a day, counting back from December 14, 2026.
const cards = Array.from({ length: cardCount }, (_, index) => {
  const day = new Date(Date.UTC(2026, 11, 14) - Math.floor(index / 5) * 86_400_000)
  return {
    id: index + 1,
    ...notes[index % notes.length]!,
    detail: `${researchers[index % researchers.length]}, ${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일`,
  }
})

// The height a card is laid out with before it is measured: the heading, then about 23 characters to a line.
const estimateHeight = (card: typeof cards[number]) => 67 + Math.ceil(card.text.length / 23) * 21
</script>

<template>
  <div class="example-surface">
    <UIVirtualMasonry
      :items="cards"
      :get-i-d="(card: typeof cards[number]) => card.id"
      :initial-viewport="{ x: 0, y: 0, width: 690, height: 270 }"
      :min-lane-size="174" :max-lanes="4" :lane-gap="8"
      :estimate-item-size="estimateHeight"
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
              <span class="example-label__detail">{{ card.detail }}</span>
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
  margin: var(--opus-space-sm) 0 0;
  color: var(--opus-color-text-muted);
}
</style>

<style scoped>
.example-label {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.example-label__text {
  display: grid;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

:where(.example-label strong) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}
</style>

<style scoped>
.example-surface {
  --example-surface-padding: var(--opus-space-sm);
  --example-surface-radius: var(--opus-radius-lg);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--opus-color-surface-readonly);
}

</style>
