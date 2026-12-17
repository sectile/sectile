<script setup lang="ts">
import { ref } from 'vue'

const slides = [
  { id: 'frame', title: '틀의 구조' },
  { id: 'assembly', title: '조립 순서' },
  { id: 'review', title: '조립 확인' },
]

const activeSlide = ref<string | null>('frame')
</script>

<template>
  <UICarousel v-model="activeSlide" :slides="slides" label="조립 안내">
    <template #slide="{ slide }">
      <strong>{{ slide.title }}</strong>
      <WireframePlaceholder block size="lg" />
    </template>
    <template #controls>
      <UICarouselPrevious />
      <UICarouselIndicatorGroup>
        <UICarouselIndicator v-for="slide in slides" :key="slide.id" :value="slide.id"
          :aria-label="`${slide.title} 슬라이드`" />
      </UICarouselIndicatorGroup>
      <UICarouselNext />
    </template>
  </UICarousel>
</template>
