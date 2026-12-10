<script setup lang="ts">
import { type CheckboxValue } from "@connextable/ui";

const checked = defineModel<CheckboxValue>({ default: "indeterminate" });

const label = "선택 상태";
</script>

<template>
  <UICheckbox v-model="checked" :label="label" />
</template>
