<script setup lang="ts">
const articles = [
  { id: 'petals', title: '꽃잎을 가까이에서 찍는 법', detail: '사진, 8분', src: '/lightbox/pink-flower.jpg' },
  { id: 'violet', title: '색으로 들꽃 구별하기', detail: '식물, 5분', src: '/lightbox/purple-flowers.jpg' },
  { id: 'bees', title: '벌이 모이는 꽃밭 만들기', detail: '정원, 12분', src: '/lightbox/bees.jpg' },
  { id: 'bud', title: '꽃봉오리가 열리는 순간', detail: '영상, 3분', src: '/lightbox/flower-poster.jpg' },
  { id: 'dry', title: '꽃을 말려 오래 두기', detail: '생활, 6분', src: '/lightbox/pink-flower.jpg' },
  { id: 'pot', title: '베란다에서 키우기 좋은 꽃', detail: '식물, 9분', src: '/lightbox/purple-flowers.jpg' },
]
</script>

<template>
  <UICarousel :slides="articles" slide-width="13rem" :wrap="false" label="읽을거리">
    <template #slide="{ slide }">
      <article class="article">
        <UIImage :src="slide.src" alt="" ratio="4/3" />
        <strong>{{ slide.title }}</strong>
        <span>{{ slide.detail }}</span>
      </article>
    </template>
  </UICarousel>
</template>

<style scoped>
.article { display: grid; align-content: start; gap: var(--opus-space-2xs); }
.article strong { margin-block-start: var(--opus-space-xs); }
.article span { color: var(--opus-color-text-muted); }
</style>
