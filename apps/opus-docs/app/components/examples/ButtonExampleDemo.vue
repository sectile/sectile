<script setup lang="ts">
const guests = defineModel<number>("guests", { default: 1 });
</script>

<template>
  <UIButton @click="guests++">참석자 추가</UIButton>
</template>
