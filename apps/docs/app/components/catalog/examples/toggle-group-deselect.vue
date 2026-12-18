<script setup lang="ts">
const options = ['왼쪽', '가운데', '오른쪽'].map(value => ({ value, label: value }))
</script>

<template>
  <UIToggleGroup deselectable :default-value="['가운데']" :options="options" label="텍스트 정렬" />
</template>
