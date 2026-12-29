<script setup lang="ts">
const steps = [
  { id: 'cut', title: '줄기 자르기', description: '줄기 끝을 비스듬히 2cm쯤 잘라 냅니다.', src: '/lightbox/purple-flowers.jpg' },
  { id: 'water', title: '물에 담그기', description: '잎이 물에 잠기지 않게 떼고 찬물에 꽂습니다.', src: '/lightbox/pink-flower.jpg' },
  { id: 'place', title: '놓을 곳 고르기', description: '직사광선이 닿지 않는 서늘한 곳에 둡니다.', src: '/lightbox/flower-poster.jpg' },
]
</script>

<template>
  <UICarousel :slides="steps" indicators label="꽃을 오래 두고 보는 방법">
    <template #slide="{ slide }">
      <figure class="step">
        <UIImage :src="slide.src" alt="" ratio="16/10" />
        <figcaption>
          <strong>{{ slide.title }}</strong>
          <span>{{ slide.description }}</span>
        </figcaption>
      </figure>
    </template>
  </UICarousel>
</template>

<style scoped>
.step { display: grid; align-content: start; gap: var(--opus-space-sm); margin: 0; }
.step figcaption { display: grid; gap: var(--opus-space-2xs); }
.step span { color: var(--opus-color-text-muted); }
</style>
