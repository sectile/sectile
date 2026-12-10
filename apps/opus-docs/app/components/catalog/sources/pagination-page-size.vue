<script setup lang="ts">
const size = defineModel<number>("size", { default: 20 });

const page = defineModel<number>("page", { default: 1 });
</script>

<template>
  <UIPagination v-model="page" v-model:items-per-page="size" :total="240" />
</template>
