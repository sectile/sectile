<script setup lang="ts">
const photos = [
  { id: 'petals', title: '연분홍 꽃잎', src: '/lightbox/pink-flower.jpg' },
  { id: 'violet', title: '보랏빛 꽃 무리', src: '/lightbox/purple-flowers.jpg' },
  { id: 'bud', title: '막 피어나는 꽃봉오리', src: '/lightbox/flower-poster.jpg' },
]
</script>

<template>
  <UICarousel :slides="photos" autoplay indicators label="이번 주 꽃 사진">
    <template #slide="{ slide }">
      <UIImage :src="slide.src" :alt="slide.title" ratio="16/10" />
    </template>
  </UICarousel>
</template>
