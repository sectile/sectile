<script setup lang="ts">

import { ref } from 'vue'
const value = ref({ hour: 9, minute: 30, second: 0, millisecond: 0 })
</script>

<template>
  <label>
    <span>시작 시각</span>
    <UITimeField picker :min="{ hour: 9, minute: 0, second: 0, millisecond: 0 }" :max="{ hour: 17, minute: 0, second: 0, millisecond: 0 }" v-model="value" />
  </label>
</template>
