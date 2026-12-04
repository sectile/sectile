<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-tree-grid-async.vue";

const loading = ref(false);
const rowCount = ref(0);


</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:loading="loading" v-model:row-count="rowCount" />
    <template #footer>
        <output>{{ loading ? '프로젝트를 불러오는 중' : `표시 중인 행 ${rowCount}개` }}</output>
      </template>
  </PlaygroundExample>
</template>
