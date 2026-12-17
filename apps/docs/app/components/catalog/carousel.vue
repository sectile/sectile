<script setup lang="ts">
import { ref } from 'vue'

const slides = ['틀의 구조', '조립 순서', '조립 확인']

const activeSlide = ref<string | null>(slides[0]!)
</script>

<template>
  <UICarousel v-model="activeSlide" :slides="slides" label="조립 안내">
    <template #slide="{ slide }">
      <strong>{{ slide.title }}</strong>
      <WireframePlaceholder block size="lg" />
    </template>
  </UICarousel>
</template>
