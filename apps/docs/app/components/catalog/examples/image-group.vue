<script setup lang="ts">
import { computed, ref } from 'vue'
import { bees, pinkFlower, purpleFlowers } from '~/data/lightbox-media'
import Example from '../sources/image-group.vue'

const visit = ref(0)
// Another address makes the browser ask for the photos again.
const photos = computed(() => [pinkFlower, purpleFlowers, bees, { src: '/lightbox/flower-poster.jpg', alt: '붉은 꽃봉오리가 열리는 모습' }]
  .map(({ src, alt }) => ({ src: visit.value ? `${src}?visit=${visit.value}` : src, alt })))
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="32rem">
    <template #header>
      <UIButton size="sm" variant="outline" @click="visit += 1">사진 다시 받기</UIButton>
    </template>
    <Example :photos />
  </InternalExample>
</template>
