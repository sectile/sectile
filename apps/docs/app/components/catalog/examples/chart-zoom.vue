<script setup lang="ts">
import { ref } from 'vue'
import Example, { axes, initialRanges } from '../sources/chart-zoom.vue'

const ranges = ref(initialRanges)
const always = ref(false)

defineOptions({ inheritAttrs: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="always" label="조작 버튼 항상 표시" size="sm" />
    </template>
    <Example v-model:ranges="ranges" :controls="always ? 'always' : 'auto'" />
    <template #footer>
      <output aria-live="off">
        <span v-for="({ id, label }, index) in axes" :key="id">
          {{ index ? ", " : "" }}{{ label }} {{ ranges[id].minimum.toFixed(0) }}–{{ ranges[id].maximum.toFixed(0) }}
        </span>
      </output>
    </template>
  </InternalExample>
</template>
