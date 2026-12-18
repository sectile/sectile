<script setup lang="ts">
import { computed } from 'vue'

const options = ['1', '2', '3', '4', '5'].map(value => ({ value, label: `${value}점` }))

const rating = defineModel<string>('rating', { default: '4' })

const { readonly = false } = defineProps<{ readonly?: boolean }>()

const attributes = computed(() => ({
  label: '만족도',
  readonly: readonly || undefined,
}))
</script>

<template>
  <UIRating v-model="rating" :options="options" v-bind="attributes" />
</template>
