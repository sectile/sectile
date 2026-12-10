<script lang="ts">
export const channels = [
  { value: "email", label: "이메일" },
  { value: "sms", label: "문자" },
  { value: "app", label: "앱 푸시" },
] as const;
</script>

<script setup lang="ts">
const selected = defineModel<readonly string[]>({ default: () => ["sms"] });
</script>

<template>
  <UICheckboxGroup v-model="selected" :options="channels" name="notificationChannels" label="알림 채널" />
</template>
