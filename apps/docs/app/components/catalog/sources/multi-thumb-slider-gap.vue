<script setup lang="ts">
const thumbs = ['최소 가격', '최대 가격']
const values = defineModel<readonly string[]>('values', { default: () => ['120', '340'] })
</script>

<template>
  <UIMultiThumbSlider v-model="values" :thumbs="thumbs" :min-gap="3" :get-thumb-label="thumb => thumb" label="가격 범위" min="50" max="500" step="10" />
</template>
