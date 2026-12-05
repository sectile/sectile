<script setup lang="ts">
import { type CheckboxValue } from "@connextable/ui";
import { computed } from "vue";

const checked = defineModel<CheckboxValue>("checked", { default: false });

const disabled = defineModel<boolean>("disabled", { default: false });

const readonly = defineModel<boolean>("readonly", { default: false });

const attributes = computed(() => ({
  label: "배포 알림",
  description: "새 버전이 배포되면 알림을 받습니다.",
  disabled: disabled.value || undefined,
  readonly: readonly.value || undefined,
}));
</script>

<template>
  <UICheckbox v-model="checked" v-bind="attributes" />
</template>
