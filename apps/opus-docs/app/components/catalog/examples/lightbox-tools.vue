<script setup lang="ts">
import { ref } from "vue"
import { flowering, pinkFlower } from "~/data/lightbox-media"

const downloadable = ref(true)
const fullscreen = ref(true)
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="downloadable" variant="outline" size="sm" label="다운로드" />
      <UISwitch v-model="fullscreen" variant="outline" size="sm" label="화면 채우기" />
    </template>
    <UILightbox :items="[pinkFlower, flowering]" label="관찰 자료 보기" :downloadable="downloadable"
      :fullscreen="fullscreen" class="lightbox-tools-example" />
  </PlaygroundExample>
</template>

<style scoped>
.lightbox-tools-example {
  inline-size: min(100%, 32rem);
  margin-inline: auto;
}
</style>
