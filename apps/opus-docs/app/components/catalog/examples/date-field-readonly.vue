<script setup lang="ts">

import { ref } from 'vue'
const value = ref({ year: 2026, month: 8, day: 22 })
</script>

<template>
  <UIDateField readonly v-model="value" label="배포 날짜" />
</template>
