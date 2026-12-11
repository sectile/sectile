<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useExampleRestore, type ExampleRestore } from '~/composables/example-restoration'
import type { ExamplePresentation } from '~/utils/example-source-file'

const props = defineProps<{
  example: ExamplePresentation
  preview?: Component
  framed?: boolean
  restore?: ExampleRestore
}>()

const restoreBindings = useExampleRestore(props.restore)
const presentation = computed(() => {
  const { timeline, ...frame } = props.example
  return frame
})
</script>

<template>
  <InternalChartTimeline v-if="example.timeline && preview" :example :preview />
  <component v-else-if="framed && preview" :is="preview" v-bind="{ ...presentation, ...restoreBindings }" />
  <InternalExample v-else v-bind="presentation">
    <slot>
      <component :is="preview" v-bind="restoreBindings" />
    </slot>
  </InternalExample>
</template>
