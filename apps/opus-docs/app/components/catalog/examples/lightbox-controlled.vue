<script setup lang="ts">
import { ref } from "vue";
import { observationMedia } from "~/data/lightbox-media";
import Example from "../sources/lightbox-controlled.vue";

const index = ref(1);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:index="index" />
    <template #footer>
      <output>마지막으로 본 자료 <strong>{{ observationMedia[index]?.label }}</strong></output>
    </template>
  </PlaygroundExample>
</template>
