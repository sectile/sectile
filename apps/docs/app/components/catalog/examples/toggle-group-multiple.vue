<script setup lang="ts">
const options = ['굵게', '기울임', '밑줄'].map(value => ({ value, label: value }))
</script>

<template>
  <UIToggleGroup multiple :options="options" label="텍스트 서식" />
</template>
