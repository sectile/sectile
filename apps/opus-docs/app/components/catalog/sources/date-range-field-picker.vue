<script setup lang="ts">
import { ref } from "vue";

const picker = defineModel<boolean>("picker", { default: true });

const period = ref({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
});
</script>

<template>
  <UIDateRangeField v-model="period" :picker="picker" />
</template>
