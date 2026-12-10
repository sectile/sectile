<script setup lang="ts">
import { ref } from "vue";

const slides = [
  { id: "first", title: "첫 번째" },
  { id: "second", title: "두 번째" },
  { id: "third", title: "세 번째" },
];

const activeSlide = ref<string | null>("first");
</script>

<template>
  <UICarousel v-model="activeSlide" :slides="slides" label="슬라이드 둘러보기">
    <template #slide="{ slide }">
      <strong>{{ slide.title }} 슬라이드</strong>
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
