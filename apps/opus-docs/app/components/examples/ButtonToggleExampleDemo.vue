<script setup lang="ts">
import { computed, ref } from "vue";

const pinned = ref(false);

const readonly = defineModel<boolean>("readonly", { default: false });

const disabled = defineModel<boolean>("disabled", { default: false });

const attributes = computed(() => ({ variant: "outline" as const, readonly: readonly.value || undefined, disabled: disabled.value || undefined }));
</script>

<template>
  <UIToggleButton v-model="pinned" v-bind="attributes">상단에 고정</UIToggleButton>
</template>
