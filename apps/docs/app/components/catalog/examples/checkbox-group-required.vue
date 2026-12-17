<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/checkbox-group-required.vue'

const submitted = ref('')

const succeeded = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:succeeded="succeeded" v-model:submitted="submitted" />
    <template #footer><output><span v-if="succeeded">제출한 채널 {{ submitted }}</span></output></template>
  </InternalExample>
</template>
