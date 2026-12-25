<script setup lang="ts">
import { ref } from 'vue'

const sizes = [8, 10, 12, 14, 16, 20, 24, 32, 48, 72]
const size = ref('16')

function followSizes(request: { step: string; value: string; draft: string | null; cancel: () => void }) {
  request.cancel()
  const from = Number(request.draft) || Number(request.value)
  const up = request.step === 'increment' || request.step === 'page-up'
  const next = up ? sizes.find(item => item > from) : sizes.findLast(item => item < from)
  if (next !== undefined) size.value = String(next)
}
</script>

<template>
  <UISpinButton v-model="size" label="글자 크기" min="8" max="72" unit="px" @step-request="followSizes" />
</template>
