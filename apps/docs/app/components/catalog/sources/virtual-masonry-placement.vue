<script setup lang="ts">
const { sequential = false } = defineProps<{ sequential?: boolean }>()

const memos = [
  { title: '이사 준비', lines: ['인터넷 이전 신청', '전입 신고', '도시가스 전출 예약', '냉장고 비우기'] },
  { title: '세탁소', lines: ['코트 2벌 금요일 찾기'] },
  { title: '저녁 메뉴', lines: ['된장찌개', '두부 한 모 사기'] },
  { title: '주말 할 일', lines: ['베란다 화분 분갈이', '자전거 바람 넣기', '분리수거', '책 3권 반납'] },
  { title: '구독 해지', lines: ['음악 앱 12월 20일 결제 전'] },
]

// Long and short memos alternate, so the two placement policies fill the columns differently.
const notes = Array.from({ length: 120 }, (_, index) => ({ id: index + 1, ...memos[index % memos.length]! }))
</script>

<template>
  <div>
    <UIVirtualMasonry
      data-opus-virtual-layout-motion
      :items="notes"
      :get-i-d="note => note.id"
      :initial-viewport="{ x: 0, y: 0, width: 360, height: 272 }"
      :lanes="2" :lane-gap="8"
      :estimate-item-size="note => 36 + note.lines.length * 20"
      :placement="sequential ? 'round-robin' : 'shortest'"
      :item-gap="8"
      aria-label="메모 카드"
    >
      <template #item="{ value }">
        <article>
          <strong>{{ value.title }}</strong>
          <div v-for="line in value.lines" :key="line">{{ line }}</div>
        </article>
      </template>
    </UIVirtualMasonry>
  </div>
</template>
