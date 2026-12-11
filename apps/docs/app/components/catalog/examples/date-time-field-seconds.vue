<script setup lang="ts">

import { ref } from 'vue'
const value = ref({ date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 30, second: 0, millisecond: 0 } })
</script>

<template>
  <UIDateTimeField precision="second" v-model="value" label="시작 일시" />
</template>
