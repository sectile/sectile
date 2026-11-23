<script setup lang="ts">
import { UICalendar, type UIDateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const initial = { year: 2026, month: 8, day: 24 };
const selected = ref<UIDateValue | null>(initial);
</script>

<template>
  <UICalendar v-model="selected" :default-highlighted-value="initial" label="배포 달력" clearable :readonly="readonly" />
</template>
