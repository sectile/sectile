<script setup lang="ts">
const { block = true } = defineProps<{ block?: boolean }>()

const label = '결제 단계로 이동'
</script>

<template>
  <UIButton :block="block">{{ label }}</UIButton>
</template>
