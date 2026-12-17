<script lang="ts">
export const options = [
  { value: 'comfortable', label: '여백 넓게' },
  { value: 'compact', label: '촘촘하게' },
]
</script>

<script setup lang="ts">
import { computed } from 'vue'

const density = defineModel<string | null>('density', { default: 'comfortable' })

const { clearable = true, readonly = false } = defineProps<{ clearable?: boolean; readonly?: boolean }>()

const attributes = computed(() => ({
  'aria-label': '화면 밀도',
  placeholder: '밀도 선택',
  clearable: clearable || undefined,
  readonly: readonly || undefined,
}))
</script>

<template>
  <UISelect v-model="density" :options="options" v-bind="attributes" />
</template>
