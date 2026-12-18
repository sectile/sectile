<script setup lang="ts">
import { ref } from 'vue'

const ratings = ['1', '2', '3', '4', '5'].map(value => ({ value, label: `${value}점`, disabled: value === '5' }))

const rating = ref('4')

</script>

<template>
  <UIRating :options="ratings" v-model="rating" label="만족도" />
</template>
