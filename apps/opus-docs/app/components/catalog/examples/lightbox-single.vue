<script setup lang="ts">
const bees = {
  "id": "bees",
  "kind": "image",
  "label": "꽃에 내려앉은 벌",
  "description": "세로 사진입니다. 벌과 꽃잎이 잘리지 않도록 사진 전체를 표시합니다.",
  "src": "/lightbox/bees.jpg",
  "alt": "보랏빛 꽃 안쪽에 모인 벌"
} as const;
</script>

<template>
  <UILightbox :items="[bees]" label="꽃에 내려앉은 벌" class="lightbox-portrait-example" />
</template>

<style scoped>
.lightbox-portrait-example {
  max-inline-size: 19rem;
  margin-inline: auto;
}
</style>
