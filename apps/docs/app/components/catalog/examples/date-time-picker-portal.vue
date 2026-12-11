<script setup lang="ts">
import { type DateTimeValue } from '@sectile/opus'
import { ref } from 'vue'

const appointment = ref<DateTimeValue | null>({
  date: { year: 2026, month: 8, day: 22 },
  time: { hour: 9, minute: 30, second: 0, millisecond: 0 },
})
const portal = ref(false)
</script>

<template>
  <div class="opus-field">
    <UISwitch v-model="portal" label="포털 사용" />
    <div class="portal-boundary">
      <UIDateTimeField picker v-model="appointment" label="예약 일시" :portal />
    </div>
  </div>
</template>

<style scoped>
.portal-boundary {
  clip-path: inset(0 round var(--opus-control-radius));
  padding: var(--opus-space-md);
  padding-block-end: calc(var(--opus-space-md) + 3rem);
  border: 1px dashed var(--opus-color-border);
  border-radius: var(--opus-control-radius);
}
</style>
