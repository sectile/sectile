<script setup lang="ts">
import { type DateTimeValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const value = ref<DateTimeValue | null>({
  date: { year: 2026, month: 8, day: 22 },
  time: { hour: 9, minute: 30, second: 0, millisecond: 0 },
});
</script>

<template>
  <UIDateTimeField label="시작 일시" v-model="value" picker clearable :readonly="readonly" />
</template>
