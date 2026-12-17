<script setup lang="ts">
import { ref } from 'vue'

const { portal = true } = defineProps<{ portal?: boolean }>()

const time = ref({ hour: 9, minute: 30, second: 0, millisecond: 0 })
</script>

<template>
  <UITimeField picker v-model="time" label="시작 시간" precision="minute" :portal />
</template>
