<script setup lang="ts">
import { UICheckboxGroup } from "@connextable/ui";
import { ref } from "vue";

const items = [
  { value: 'core', label: 'Core' },
  { value: 'dom', label: 'DOM' },
  { value: 'vue', label: 'Vue' },
]

const selected = ref<readonly string[]>(['dom']);

</script>

<template>
  <UICheckboxGroup v-model="selected" :options="items" label="사용 중인 모듈" readonly />
</template>
