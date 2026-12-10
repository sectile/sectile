<script setup lang="ts">
import { useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/time-field-invalid.vue";

type TimeValue = InstanceType<typeof import("#components").UITimeField>["$props"]["modelValue"];

const value = ref<TimeValue>({ hour: 14, minute: 30, second: 0, millisecond: 0 });

const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:value="value" />
    <template #footer>
      <output>{{ value ? `확정 시간 ${display.time(value)}` : "확정한 시간 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
