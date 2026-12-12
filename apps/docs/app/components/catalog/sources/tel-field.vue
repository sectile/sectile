<script setup lang="ts">
const value = defineModel<string | null>('value', { default: null })
</script>

<template>
  <UITelField v-model="value" label="예약 확인 전화번호" clearable autocomplete="tel" placeholder="+82 2 1234 5678" />
</template>
