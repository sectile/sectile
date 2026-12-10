<script setup lang="ts">
import { ref } from "vue";
const observationMedia = [
  {
    id: "pink-flower",
    kind: "image",
    label: "연분홍 꽃잎",
    description: "봄에 핀 꽃의 겹친 꽃잎을 가까이에서 촬영했습니다.",
    src: "/lightbox/pink-flower.jpg",
    alt: "넓고 연분홍빛을 띠는 꽃잎 여러 장이 겹쳐 있는 모습",
  },
  {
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
  },
  {
    id: "bees",
    kind: "image",
    label: "꽃에 내려앉은 벌",
    description:
      "세로 사진입니다. 벌과 꽃잎이 잘리지 않도록 사진 전체를 표시합니다.",
    src: "/lightbox/bees.jpg",
    alt: "보랏빛 꽃 안쪽에 모인 벌",
  },
  {
    id: "purple-flowers",
    kind: "image",
    label: "보랏빛 꽃 무리",
    description: "여러 송이가 한데 모여 있는 모습입니다.",
    src: "/lightbox/purple-flowers.jpg",
    alt: "작은 보랏빛 꽃 여러 송이가 화면 안에 모여 있는 모습",
  },
] as const

const open = ref(false);

const index = defineModel<number>("index", { default: 1 });
</script>

<template>
  <div class="lightbox-controlled-example">
    <UILightbox v-model:open="open" v-model:index="index" :items="observationMedia" label="검토 중인 관찰 자료"
      loop :thumbnails="false" :close-on-interact-outside="false">
      <template #default="{ openAt }">
        <UIButton variant="outline" aria-haspopup="dialog" @click="openAt(index, $event)">
          마지막으로 본 자료 열기
        </UIButton>
      </template>
      <template #caption="{ item, index: position, total }">
        <strong>{{ position + 1 }}번째 관찰 자료 {{ item.label }}</strong>
        <p>{{ item.description }} 총 {{ total }}개입니다.</p>
      </template>
    </UILightbox>
  </div>
</template>

<style scoped>
.lightbox-controlled-example {
  display: grid;
  justify-items: center;
  gap: var(--ui-space-md);
}

</style>
