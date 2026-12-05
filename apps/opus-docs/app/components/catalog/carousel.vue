<script setup lang="ts">
import { ref } from "vue";

const slides = ["첫 번째", "두 번째", "세 번째"];

const activeSlide = ref<string | null>(slides[0]!);
</script>

<template>
  <UICarousel v-model="activeSlide" :slides="slides" label="슬라이드 둘러보기" indicators>
    <template #slide="{ slide }">
      <strong>{{ slide.title }} 슬라이드</strong>
      <WireframePlaceholder block size="lg" />
    </template>
  </UICarousel>
</template>
