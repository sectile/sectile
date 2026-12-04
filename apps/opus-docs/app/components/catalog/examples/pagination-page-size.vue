<script setup lang="ts">
import { computed, ref } from "vue";
import Example from "../sources/pagination-page-size.vue";

const size = ref(20);

const page = ref(1);

const pageSize = computed({
  get: () => String(size.value),
  set(value: string | null) {
    if (value === null) return;
    size.value = Number(value);
    page.value = 1;
  },
});

const pageSizes = [
  { value: "20", label: "20개씩 보기" },
  { value: "40", label: "40개씩 보기" },
];
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="페이지당 항목 수">
        <UISelect v-model="pageSize" size="sm" :aria-labelledby="labelId" :options="pageSizes" />
      </PlaygroundExampleControl>
    </template>
    <Example v-model:size="size" v-model:page="page" />
  </PlaygroundExample>
</template>
