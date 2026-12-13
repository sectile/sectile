<script setup lang="ts">
import { ref } from 'vue'
import Example from './sources/password-field.vue'

const revealed = ref(false)

const result = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:revealed="revealed" v-model:result="result" />
    <template #footer>
      <output>표시 상태 <strong>{{ revealed ? "보이는 중" : "가려짐" }}</strong>, 요청 <strong>{{ result || "제출 전" }}</strong></output>
    </template>
  </InternalExample>
</template>
