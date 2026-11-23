<script setup lang="ts">
import { UITimePicker } from "@connextable/ui";
import { ref } from "vue";

const time = ref({ hour: 10, minute: 30, second: 0, millisecond: 0 });
const min = { hour: 9, minute: 0, second: 0, millisecond: 0 };
const max = { hour: 17, minute: 0, second: 0, millisecond: 0 };
</script>

<template>
  <UITimePicker v-model="time" label="시작 시간" precision="minute" :policies="{ min, max }" clearable />
</template>
