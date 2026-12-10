<script setup lang="ts">
import { ref } from "vue";
import Example, { rows } from "../sources/data-table-row-details.vue";

const opened = ref<(typeof rows)[number]>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:opened="opened" />
    <template #footer>
      <output aria-live="polite">
        <template v-if="opened"><strong>{{ opened.cells.name }}</strong> {{ opened.cells.note }}</template>
        <template v-else>상세 버튼을 눌러 사용 목적을 확인하세요.</template>
      </output>
    </template>
  </PlaygroundExample>
</template>
