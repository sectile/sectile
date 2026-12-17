<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/temporal-provider-input-formats.vue'

const custom = ref(true)

const submitted = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <template #header>
      <UISwitch v-model="custom" variant="outline" size="sm" label="사용자 지정 서식" />
    </template>
    <Example :custom v-model:submitted="submitted" />
    <template #footer><output aria-label="제출 데이터"><code v-if="submitted">{{ submitted }}</code></output></template>
  </InternalExample>
</template>
