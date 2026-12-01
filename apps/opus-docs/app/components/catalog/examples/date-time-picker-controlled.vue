<script setup lang="ts">
import { type DateTimeValue } from "@connextable/ui";
import { ref } from "vue";

const open = ref(false);
const appointment = ref<DateTimeValue | null>({
  date: { year: 2026, month: 8, day: 22 },
  time: { hour: 9, minute: 30, second: 0, millisecond: 0 },
});
</script>

<template>
  <div class="appointment-controls">
    <UIDateTimeField picker v-model="appointment" v-model:open="open" input-layout="combined" label="업데이트 일시" />
    <UIButton variant="outline" @click="open = true">달력 열기</UIButton>
  </div>
</template>

<style scoped>
.appointment-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-sm);
  inline-size: 100%;
}
</style>
