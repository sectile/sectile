<script setup lang="ts">

const options = [
  { value: "email", label: "이메일" },
  { value: "sms", label: "문자", disabled: true },
];
</script>

<template>
  <UICheckboxGroup :options="options" label="알림 수단" />
</template>
