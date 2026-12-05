<script setup lang="ts">
const items = ["왼쪽", "가운데", "오른쪽"];
</script>

<template>
  <UIToggleGroup deselectable :default-value="['가운데']" :items="items" label="텍스트 정렬" />
</template>
