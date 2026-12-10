<script setup lang="ts">
import { computed, watch } from "vue";

const { length = 6 } = defineProps<{ length?: number }>();
const code = defineModel<string>("code", { default: "123" });

const completed = defineModel<boolean>("completed", { default: false });

const mask = defineModel<boolean>("mask", { default: false });

const readonly = defineModel<boolean>("readonly", { default: false });

const disabled = defineModel<boolean>("disabled", { default: false });

watch(() => length, count => { code.value = code.value.slice(0, count); });

const attributes = computed(() => ({
  label: "인증 코드",
  length,
  mask: mask.value || undefined,
  readonly: readonly.value || undefined,
  disabled: disabled.value || undefined,
}));
</script>

<template>
  <UIPinInput v-bind="attributes" v-model="code" :transition="({ current }) => completed = current" />
</template>
