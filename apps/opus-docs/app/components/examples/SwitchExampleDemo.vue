<script lang="ts">
export const sizes = ["sm", "md", "lg"] as const;
</script>

<script setup lang="ts">
import { computed } from "vue";

const receiveCommentNotifications = defineModel<boolean>("receiveCommentNotifications", { default: true });

const size = defineModel<string | null>("size", { default: "md" });

const readonly = defineModel<boolean>("readonly", { default: false });

const disabled = defineModel<boolean>("disabled", { default: false });

const attributes = computed(() => ({
  label: "댓글 알림",
  variant: "outline" as const,
  size: sizes.find(value => value === size.value),
  readonly: readonly.value || undefined,
  disabled: disabled.value || undefined,
}));
</script>

<template>
  <UISwitch v-model="receiveCommentNotifications" v-bind="attributes" />
</template>
