<script lang="ts">
import { computed } from "vue";

export const initialValue = "11월 정산 배포";
</script>

<script setup lang="ts">
const text = defineModel<string>("text", { default: initialValue });

const readonly = defineModel<boolean>("readonly", { default: false });

const submitOnBlur = defineModel<boolean>("submitOnBlur", { default: false });

const attributes = computed(() => ({
  label: "배포 이름",
  placeholder: "예: 11월 정산 배포",
  readonly: readonly.value || undefined,
  submitOnBlur: submitOnBlur.value || undefined,
}));
</script>

<template>
  <UIEditable v-model="text" v-bind="attributes" />
</template>
