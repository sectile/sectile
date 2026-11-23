<script setup lang="ts">
import { UITimeField, type UITimeValue } from "@connextable/ui";
import { ref, useId } from "vue";

defineProps<{ readonly?: boolean }>();

const id = useId();
const value = ref<UITimeValue | null>({ hour: 9, minute: 30, second: 0, millisecond: 0 });
</script>

<template>
  <div>
    <label :for="id">시작 시각</label>
    <UITimeField :id="id" v-model="value" clearable :readonly="readonly" />
  </div>
</template>
