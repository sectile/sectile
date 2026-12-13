<script setup lang="ts">
import { ref } from 'vue'
import Example from './sources/email-field.vue'

const clearable = ref(false)

const result = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <template #header>
      <UISwitch variant="outline" v-model="clearable" size="sm" label="clearable" />
    </template>
    <Example v-model:result="result" :clearable />
    <template #footer><output>구독 신청 주소 <strong>{{ result || "신청 전" }}</strong></output></template>
  </InternalExample>
</template>
