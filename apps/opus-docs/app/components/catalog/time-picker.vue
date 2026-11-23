<script setup lang="ts">
import { UITimePicker, type UITimeValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const time = ref<UITimeValue | null>({ hour: 9, minute: 30, second: 0, millisecond: 0 });
</script>

<template>
  <UITimePicker label="시간 선택" v-model="time" clearable :readonly="readonly" />
</template>
