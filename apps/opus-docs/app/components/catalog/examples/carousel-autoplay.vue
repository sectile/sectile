<script setup lang="ts">
import { ref } from "vue";

const slides = ["첫 번째", "두 번째", "세 번째"];

const activeSlide = ref<string | null>(slides[0]!);
</script>

<template>
  <UICarousel
    v-model="activeSlide"
    :slides="slides"
    autoplay
    indicators
    label="자동 전환 슬라이드"
    :get-pause-label="paused => paused ? '자동 재생 시작' : '자동 재생 일시 정지'"
  >
    <template #slide="{ slide }">
      <strong>{{ slide.title }} 슬라이드</strong>
      <WireframePlaceholder block size="lg" />
    </template>
  </UICarousel>
</template>
