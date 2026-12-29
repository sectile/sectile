<script setup lang="ts">
const photos = [
  { id: 'petals', title: '연분홍 꽃잎', src: '/lightbox/pink-flower.jpg' },
  { id: 'violet', title: '보랏빛 꽃 무리', src: '/lightbox/purple-flowers.jpg' },
  { id: 'bees', title: '꽃에 내려앉은 벌', src: '/lightbox/bees.jpg' },
  { id: 'bud', title: '막 피어나는 꽃봉오리', src: '/lightbox/flower-poster.jpg' },
]
</script>

<template>
  <UICarousel :slides="photos" label="상품 사진">
    <template #slide="{ slide }">
      <UIImage :src="slide.src" :alt="slide.title" ratio="1/1" />
    </template>
    <template #controls>
      <UICarouselPrevious />
      <UICarouselNext />
      <UICarouselIndicatorGroup>
        <UICarouselIndicator v-for="photo in photos" :key="photo.id" :value="photo.id" :aria-label="`${photo.title} 사진`">
          <UIImage :src="photo.src" alt="" ratio="1/1" />
        </UICarouselIndicator>
      </UICarouselIndicatorGroup>
    </template>
  </UICarousel>
</template>
