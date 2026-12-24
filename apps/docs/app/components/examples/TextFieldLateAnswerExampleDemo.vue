<script setup lang="ts">
import { ref } from 'vue'

const { tidyCode } = defineProps<{ tidyCode: (code: string) => Promise<string> }>()

const code = ref('')
let latest = 0

async function change(value: string) {
  code.value = value
  const request = ++latest
  // Keep the typed text when no answer arrives.
  const answer = await tidyCode(value).catch(() => value)
  if (request === latest) code.value = answer
}
</script>

<template>
  <UITextField :model-value="code" label="쿠폰 코드" placeholder="spring 2027" @update:model-value="change" />
</template>
