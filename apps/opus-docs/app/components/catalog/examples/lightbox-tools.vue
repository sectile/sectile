<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/lightbox-tools.vue";

const downloadable = ref(true)

const fullscreen = ref(true)
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="downloadable" variant="outline" size="sm" label="다운로드" />
      <UISwitch v-model="fullscreen" variant="outline" size="sm" label="화면 채우기" />
    </template>
    <Example v-model:downloadable="downloadable" v-model:fullscreen="fullscreen" />
  </PlaygroundExample>
</template>
