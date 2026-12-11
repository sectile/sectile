<script setup lang="ts">
import { ref } from 'vue'

const slides = [
  { id: 'frame', title: '틀의 구조', description: '틀의 각 부분과 고정 위치를 확인합니다.' },
  { id: 'assembly', title: '조립 순서', description: '안쪽 부품부터 순서대로 결합합니다.' },
  { id: 'review', title: '조립 확인', description: '연결부의 틈과 움직임을 확인합니다.' },
]

const activeSlide = ref<string | null>('frame')
</script>

<template>
  <UICarousel v-model="activeSlide" :slides="slides" label="조립 안내 슬라이드">
    <template #slide="{ slide }">
      <figure class="slide-preview">
        <WireframePlaceholder block size="lg" />
        <figcaption>
          <strong>{{ slide.title }}</strong>
          <span>{{ slide.description }}</span>
        </figcaption>
      </figure>
    </template>
  </UICarousel>
</template>

<style scoped>
.slide-preview { display: grid; gap: var(--opus-space-sm); margin: 0; }
.slide-preview figcaption { display: grid; gap: var(--opus-space-2xs); }
</style>
