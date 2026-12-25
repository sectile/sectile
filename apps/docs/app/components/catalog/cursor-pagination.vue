<script setup lang="ts">
import { ref } from 'vue'

const page = ref(1)
</script>

<template>
  <UICursorPagination v-model="page" :has-previous="page > 1" :has-next="page < 4" />
</template>
