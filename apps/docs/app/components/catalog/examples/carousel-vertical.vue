<script setup lang="ts">
const photos = [
  { id: 'bees', title: '꽃에 내려앉은 벌', src: '/lightbox/bees.jpg' },
  { id: 'petals', title: '연분홍 꽃잎', src: '/lightbox/pink-flower.jpg' },
  { id: 'violet', title: '보랏빛 꽃 무리', src: '/lightbox/purple-flowers.jpg' },
]
</script>

<template>
  <UICarousel :slides="photos" orientation="vertical" indicators label="세로로 넘기는 사진" class="photos">
    <template #slide="{ slide }">
      <UIImage :src="slide.src" :alt="slide.title" ratio="4/5" />
    </template>
  </UICarousel>
</template>

<style scoped>
.photos { block-size: auto; aspect-ratio: 4 / 5; }
</style>
