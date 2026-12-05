<script lang="ts">
export const initialValue = "제목 없음";
</script>

<script setup lang="ts">
import { computed } from "vue";

const text = defineModel<string>("text", { default: initialValue });

const readonly = defineModel<boolean>("readonly", { default: false });

const submitOnBlur = defineModel<boolean>("submitOnBlur", { default: false });

const attributes = computed(() => ({
  label: "이름",
  placeholder: "이름 입력",
  readonly: readonly.value || undefined,
  submitOnBlur: submitOnBlur.value || undefined,
}));
</script>

<template>
  <p>이름 <UIEditable v-model="text" v-bind="attributes" /></p>
</template>
