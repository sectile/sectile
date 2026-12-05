<script setup lang="ts">
const items = ["굵게", "기울임", "밑줄"];
</script>

<template>
  <UIToggleGroup multiple :items="items" label="텍스트 서식" />
</template>
