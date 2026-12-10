<script setup lang="ts">
import { type TimeValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const hours = ref<{ start: TimeValue; end: TimeValue } | null>({
  start: { hour: 9, minute: 30, second: 0, millisecond: 0 },
  end: { hour: 17, minute: 45, second: 0, millisecond: 0 },
});
</script>

<template>
  <UITimeRangeField
    v-model="hours"
    precision="minute"
    aria-label="운영 시간"
    start-label="운영 시작"
    end-label="운영 종료"
    picker
    clearable
    :readonly="readonly"
  />
</template>
