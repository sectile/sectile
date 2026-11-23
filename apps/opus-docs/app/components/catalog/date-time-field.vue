<script setup lang="ts">
import { UIDateTimeField, type UIDateTimeValue } from "@connextable/ui";
import { ref, useId } from "vue";

defineProps<{ readonly?: boolean }>();

const id = useId();
const value = ref<UIDateTimeValue | null>({
  date: { year: 2026, month: 8, day: 22 },
  time: { hour: 9, minute: 30, second: 0, millisecond: 0 },
});
</script>

<template>
  <div>
    <label :for="id">시작 일시</label>
    <UIDateTimeField :id="id" v-model="value" clearable :readonly="readonly" />
  </div>
</template>
