<script setup lang="ts">

const titles = ['열람실 좌석 예약 시간 변경', '전자책 대출 한도 확대', '겨울방학 독서 교실 모집', '도서 반납함 점검', '신착 도서 입고', '야간 개관 연장', '주차장 이용 안내']

const details = [
  '평일 저녁 9시까지 좌석을 예약할 수 있습니다. 주말 예약 시간은 그대로입니다.',
  '수리하는 동안 1층 안내 데스크에서 반납을 받습니다. 연체료는 부과하지 않습니다.',
  '초등학생 3학년부터 6학년까지 신청할 수 있으며 선착순 20명을 모집합니다.',
]

// One notice a day, newest first; every tenth one carries a second line.
const rows = Array.from({ length: 1000 }, (_, index) => {
  const day = new Date(Date.UTC(2026, 11, 14) - index * 86_400_000)
  return {
    id: `notice-${index}`,
    title: `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일 ${titles[index % titles.length]}`,
    detail: index % 10 === 0 ? details[(index / 10) % details.length] : undefined,
  }
})
</script>

<template>
  <UIVirtualList
    :items="rows"
    :get-i-d="(row: typeof rows[number]) => row.id"
    :estimate-item-size="row => row.detail ? 72 : 40"
    :overscan="576"
    :initial-viewport="{ x: 0, y: 0, width: 724, height: 286 }"
    aria-label="도서관 공지"
  >
    <template #item="{ value: row }">
      <div>
        {{ row.title }}
        <p v-if="row.detail">{{ row.detail }}</p>
      </div>
    </template>
  </UIVirtualList>
</template>
