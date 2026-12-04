<script setup lang="ts">
const flowering = {
  id: "flowering",
  kind: "video",
  label: "꽃봉오리가 열리는 순간",
  description: "꽃이 피는 과정을 약 5초로 압축한 영상입니다.",
  poster: "/lightbox/flower-poster.jpg",
  sources: [
    { src: "/lightbox/flower.m3u8", type: "application/vnd.apple.mpegurl" },
    { src: "/lightbox/flower.mp4", type: "video/mp4" },
  ],
  downloadSrc: "/lightbox/flower.mp4",
} as const
const pinkFlower = {
  id: "pink-flower",
  kind: "image",
  label: "연분홍 꽃잎",
  description: "봄에 핀 꽃의 겹친 꽃잎을 가까이에서 촬영했습니다.",
  src: "/lightbox/pink-flower.jpg",
  alt: "넓고 연분홍빛을 띠는 꽃잎 여러 장이 겹쳐 있는 모습",
} as const

const downloadable = defineModel<boolean>("downloadable", { default: true });

const fullscreen = defineModel<boolean>("fullscreen", { default: true });
</script>

<template>
  <UILightbox :items="[pinkFlower, flowering]" label="관찰 자료 보기" :downloadable="downloadable"
    :fullscreen="fullscreen" class="lightbox-tools-example" />
</template>

<style scoped>
.lightbox-tools-example {
  inline-size: min(100%, 32rem);
  margin-inline: auto;
}
</style>
