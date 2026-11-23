<script setup lang="ts">
import { UIDateField, type UIDateValue } from "@connextable/ui";
import { ref, useId } from "vue";

defineProps<{ readonly?: boolean }>();

const id = useId();
const value = ref<UIDateValue | null>({ year: 2026, month: 8, day: 22 });
</script>

<template>
  <div>
    <label :for="id">배포 날짜</label>
    <UIDateField :id="id" v-model="value" clearable :readonly="readonly" />
  </div>
</template>
