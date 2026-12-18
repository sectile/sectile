<script setup lang="ts">
const memos = [
  { title: '장보기', lines: ['우유 2팩', '대파 한 단', '달걀 30구'] },
  { title: '택배 반품', lines: ['편의점 접수 마감 오후 6시'] },
  { title: '병원 예약', lines: ['화요일 오전 10시 치과', '보험 청구 서류 챙기기'] },
  { title: '여행 준비', lines: ['여권 유효기간 확인', '환전 30만 원', '숙소 체크인 오후 3시'] },
  { title: '관리비 납부', lines: ['12월 25일까지 자동이체 확인'] },
  { title: '독서 모임', lines: ['『작별하지 않는다』 3장까지', '토요일 오후 2시 합정'] },
]

// Each memo has one to three lines, so the cards have different heights.
const cards = Array.from({ length: 200 }, (_, index) => ({ id: index + 1, ...memos[index % memos.length]! }))
</script>

<template>
  <UIVirtualMasonry
    data-opus-virtual-layout-motion
    :items="cards"
    :get-i-d="card => card.id"
    :initial-viewport="{ x: 0, y: 0, width: 478, height: 270 }"
    :min-lane-size="104" :max-lanes="4" :lane-gap="8"
    :estimate-item-size="card => 39 + card.lines.length * 21"
    :item-gap="8"
    aria-label="반응형 메모 카드"
  >
    <template #item="{ value }">
      <article>
        <strong>{{ value.title }}</strong>
        <div v-for="line in value.lines" :key="line">{{ line }}</div>
      </article>
    </template>
  </UIVirtualMasonry>
</template>
