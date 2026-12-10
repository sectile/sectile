<script setup lang="ts">
const channels = ["이메일", "문자", "푸시"];

const selected = defineModel<string | readonly string[]>("selected", { default: () => [] });
</script>

<template>
  <div>
    <UIListbox v-model="selected" :items="channels" selection-mode="multiple" label="알림 수단" />
  </div>
</template>
