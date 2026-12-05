<script setup lang="ts">
import { type TimeValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const value = ref<TimeValue | null>({ hour: 9, minute: 30, second: 0, millisecond: 0 });
</script>

<template>
  <UITimeField label="시각" v-model="value" picker clearable :readonly="readonly" />
</template>
