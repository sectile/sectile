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
  <UICarousel v-model="activeSlide" :slides="slides" indicators label="슬라이드 영역">
    <template #slide="{ slide }">
      <figure class="slide-preview">
        <WireframePlaceholder block size="lg" />
        <figcaption>{{ slide.title }} 슬라이드</figcaption>
      </figure>
    </template>
  </UICarousel>
</template>

<style scoped>
.slide-preview { display: grid; gap: var(--ui-space-sm); margin: 0; }
</style>
