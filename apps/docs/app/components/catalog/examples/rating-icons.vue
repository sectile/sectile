<script setup lang="ts">
import { Heart } from '@lucide/vue'
import { ref } from 'vue'

const scores = ['1', '2', '3', '4', '5'].map(value => ({ value, label: `${value}점` }))

const rating = ref('3')
</script>

<template>
  <UIRating v-model="rating" :options="scores" :icon="Heart" label="만족도" />
</template>
