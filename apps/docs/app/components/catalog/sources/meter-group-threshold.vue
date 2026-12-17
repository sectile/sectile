<script setup lang="ts">
import { computed } from 'vue'

const { mediaGrown = false } = defineProps<{
  mediaGrown?: boolean
}>()

const items = computed(() => [
  { id: 'docs', label: '문서', value: 25 },
  { id: 'media', label: '미디어', value: mediaGrown ? 52 : 12 },
])
</script>

<template>
  <UIMeterGroup :items="items" :max="100" :low="55" :high="75" :optimum="30" label="자료실 사용량">
    <template #footer="{ zone }">
      <small role="status">{{ zone === "optimum" ? "여유 있음" : zone === "suboptimal" ? "용량 주의" : "용량 정리 필요" }}</small>
    </template>
  </UIMeterGroup>
</template>
