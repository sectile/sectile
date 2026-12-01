<script setup lang="ts">
import { type DateTimeRange } from "@connextable/ui";
import { ref } from "vue";

const range = ref<DateTimeRange | null>(null);
</script>

<template>
  <UIDateTimeRangeField picker v-model="range" label="방문 일정" />
</template>
