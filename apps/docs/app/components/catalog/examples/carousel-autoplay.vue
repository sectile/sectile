<script setup lang="ts">
import { ref } from 'vue'

const slides = ['틀의 구조', '조립 순서', '조립 확인']

const activeSlide = ref<string | null>(slides[0]!)
</script>

<template>
  <UICarousel
    v-model="activeSlide"
    :slides="slides"
    autoplay
    indicators
    label="조립 안내 자동 전환"
    :get-pause-label="paused => paused ? '자동 재생 시작' : '자동 재생 일시 정지'"
  >
    <template #slide="{ slide }">
      <strong>{{ slide.title }}</strong>
      <WireframePlaceholder block size="lg" />
    </template>
  </UICarousel>
</template>
