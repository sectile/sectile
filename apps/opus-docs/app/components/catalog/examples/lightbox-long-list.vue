<script setup lang="ts">
import { observationMedia } from "~/data/lightbox-media"

const items = Array.from({ length: 20 }, (_, batch) =>
  observationMedia.map((item, index) => {
    const position = batch * observationMedia.length + index + 1
    return { ...item, id: `${item.id}-${position}`, label: `${item.label} ${position}` }
  }),
).flat()
</script>

<template>
  <UILightbox :items="items" label="정원 관찰 자료" :loop="false">
    <template #default="{ openAt }">
      <UIButton variant="outline" aria-haspopup="dialog" @click="openAt(0, $event)">
        미디어 {{ items.length }}개 보기
      </UIButton>
    </template>
  </UILightbox>
</template>
