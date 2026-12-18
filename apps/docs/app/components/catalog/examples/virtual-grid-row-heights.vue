<script setup lang="ts">

const places = ['경복궁 근정전', '북촌 한옥마을', '남산 전망대', '서울숲 산책로', '광장시장', '한강 반포대교', '을지로 골목', '덕수궁 돌담길', '낙산 성곽길', '익선동 카페거리', '청계천', '창덕궁 후원']

const memos = ['해 질 무렵 삼각대로 찍은 장노출 사진', '역광이라 노출을 한 단계 올려서 촬영', '인물 사진 보정 전 원본, 앨범 표지 후보']

// Photos from a two-week trip, one tile each; every sixth photo carries a memo, so its row grows taller.
const tiles = Array.from({ length: 200 }, (_, index) => ({
  id: index + 1,
  title: `${places[index % places.length]}, 12월 ${1 + Math.floor(index / 15)}일`,
  memo: index % 6 === 2 ? memos[Math.floor(index / 6) % memos.length] : undefined,
}))
</script>

<template>
  <UIVirtualGrid
    :items="tiles"
    :get-i-d="tile => tile.id"
    :lanes="3" :lane-gap="8"
    :initial-viewport="{ x: 0, y: 0, width: 708, height: 270 }"
    :row-gap="8"
    aria-label="높이가 다른 사진 메모"
  >
    <template #item="{ value }">
      <div>
        {{ value.title }}
        <div v-if="value.memo">{{ value.memo }}</div>
      </div>
    </template>
  </UIVirtualGrid>
</template>
