<script setup lang="ts">
const pinkFlower = {
  id: 'pink-flower',
  kind: 'image',
  label: '연분홍 꽃잎',
  description: '봄에 핀 꽃의 겹친 꽃잎을 가까이에서 촬영했습니다.',
  src: '/lightbox/pink-flower.jpg',
  alt: '넓고 연분홍빛을 띠는 꽃잎 여러 장이 겹쳐 있는 모습',
} as const
const purpleFlowers = {
  id: 'purple-flowers',
  kind: 'image',
  label: '보랏빛 꽃 무리',
  description: '여러 송이가 한데 모여 있는 모습입니다.',
  src: '/lightbox/purple-flowers.jpg',
  alt: '작은 보랏빛 꽃 여러 송이가 화면 안에 모여 있는 모습',
} as const

const viewTransition = defineModel<boolean>('viewTransition', { default: false })
</script>

<template>
  <div class="lightbox-motion-example">
    <UILightbox :items="[pinkFlower, purpleFlowers]" label="사진 보기"
      :view-transition="viewTransition" />
  </div>
</template>

<style scoped>
.lightbox-motion-example {
  display: grid;
  justify-items: start;
  gap: var(--opus-space-md);
  inline-size: min(100%, 32rem);
  margin-inline: auto;
}

.lightbox-motion-example > :last-child {
  inline-size: 100%;
}
</style>
