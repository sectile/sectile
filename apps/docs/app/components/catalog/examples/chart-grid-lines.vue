<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/chart-grid-lines.vue'

const vertical = ref(true)

const horizontal = ref(true)

const dense = ref(false)

const drawnTicks = ref(0)

defineOptions({ inheritAttrs: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="vertical" variant="outline" size="sm" label="세로 보조선" />
      <UISwitch v-model="horizontal" variant="outline" size="sm" label="가로 보조선" />
      <UISwitch v-model="dense" variant="outline" size="sm" label="촘촘한 눈금" />
    </template>
    <Example :vertical :horizontal :dense v-model:drawn-ticks="drawnTicks" />
    <template #footer>
      <output v-if="drawnTicks">
        세로 {{ vertical ? "켜짐" : "꺼짐" }}, 가로 {{ horizontal ? "켜짐" : "꺼짐" }},
        축마다 눈금 {{ drawnTicks }}개
      </output>
    </template>
  </InternalExample>
</template>
