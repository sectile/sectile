<script setup lang="ts">
import { ref } from "vue";
import Example, { total, lastPage, number } from "../sources/data-table-pages.vue";

const page = ref<number>();


</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:page="page" />
    <template #footer v-if="page !== undefined">
        <output>{{ number.format(page) }} / {{ number.format(lastPage) }} 페이지 (총 {{ number.format(total) }}건)</output>
      </template>
  </PlaygroundExample>
</template>
