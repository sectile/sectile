<script setup lang="ts">
const checked = defineModel<boolean | 'indeterminate'>({ default: 'indeterminate' })

const label = '선택 상태'
</script>

<template>
  <UICheckbox v-model="checked" :label="label" />
</template>
