<script setup lang="ts">
const options = ['굵게', '기울임', '밑줄'].map(value => ({ value, label: value }))
</script>

<template>
  <UIToggleGroup selection-mode="multiple" :options="options" label="텍스트 서식" />
</template>
