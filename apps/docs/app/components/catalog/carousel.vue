<script setup lang="ts">
import { ref } from 'vue'

const photos = [
  { id: 'petals', title: '연분홍 꽃잎', src: '/lightbox/pink-flower.jpg' },
  { id: 'violet', title: '보랏빛 꽃 무리', src: '/lightbox/purple-flowers.jpg' },
  { id: 'bud', title: '막 피어나는 꽃봉오리', src: '/lightbox/flower-poster.jpg' },
]

const activePhoto = ref<string | null>('petals')
</script>

<template>
  <UICarousel v-model="activePhoto" :slides="photos" indicators label="봄꽃 사진">
    <template #slide="{ slide }">
      <UIImage :src="slide.src" :alt="slide.title" ratio="16/10" />
    </template>
  </UICarousel>
</template>
