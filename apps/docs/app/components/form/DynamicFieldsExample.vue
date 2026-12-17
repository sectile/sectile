<script setup lang="ts">
import { ref } from 'vue'
import Example from './DynamicFieldsExampleDemo.vue'
import source from './DynamicFieldsExampleDemo.vue?example-code&raw'

const submittedAgenda = ref<string[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:submitted-agenda="submittedAgenda" />
    <template #footer><output><span v-if="submittedAgenda.length">등록한 안건 {{ submittedAgenda.length }}건: {{ submittedAgenda.join(", ") }}</span></output></template>
  </InternalExample>
</template>
