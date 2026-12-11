<script setup lang="ts">
import { ref } from 'vue'
import Example from './ButtonToggleExampleDemo.vue'
import source from './ButtonToggleExampleDemo.vue?example-code&raw'

const readonly = ref(false)

const disabled = ref(false)
</script>

<template>
  <InternalExample id="ToggleButton" title="토글 상태 연결" description="v-model로 켜짐 상태를 연결하면 aria-pressed가 함께 바뀝니다. readonly와 disabled를 켜면 variant마다 켜진 버튼과 꺼진 버튼이 어떻게 보이는지 비교할 수 있습니다." :source="source">
    <template #header>
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
      <UISwitch variant="outline" v-model="disabled" size="sm" label="disabled" />
    </template>
    <Example v-model:readonly="readonly" v-model:disabled="disabled" />
  </InternalExample>
</template>
