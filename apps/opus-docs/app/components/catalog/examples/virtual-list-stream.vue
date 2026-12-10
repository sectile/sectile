<script setup lang="ts">
import { ref } from "vue";
import Example, { batchSize, total } from "../sources/virtual-list-stream.vue";

const loaded = ref(batchSize);


const loading = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:loading="loading" v-model:loaded="loaded" />
    <template #footer>
      <output aria-live="polite">{{ loading ? '다음 기록을 불러오는 중' : `${loaded} / ${total}건 불러옴` }}</output>
    </template>
  </PlaygroundExample>
</template>
