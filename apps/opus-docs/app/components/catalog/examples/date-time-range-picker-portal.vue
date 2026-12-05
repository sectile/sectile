<script setup lang="ts">
import { type DateTimeRange } from "@connextable/ui";
import { ref } from "vue";

const range = ref<DateTimeRange | null>({
  start: {
    date: { year: 2026, month: 8, day: 22 },
    time: { hour: 9, minute: 30, second: 0, millisecond: 0 },
  },
  end: {
    date: { year: 2026, month: 8, day: 25 },
    time: { hour: 17, minute: 30, second: 0, millisecond: 0 },
  },
});
const portal = ref(false);
</script>

<template>
  <div class="ui-field">
    <UISwitch v-model="portal" label="포털 사용" />
    <div class="portal-boundary">
      <UIDateTimeRangeField picker v-model="range" label="방문 일정" :portal />
    </div>
  </div>
</template>

<style scoped>
.portal-boundary {
  clip-path: inset(0 round var(--ui-control-radius));
  padding: var(--ui-space-md);
  padding-block-end: calc(var(--ui-space-md) + 3rem);
  border: 1px dashed var(--ui-color-border);
  border-radius: var(--ui-control-radius);
}
</style>
