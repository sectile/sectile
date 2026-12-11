<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import type { ExamplePresentation } from '~/utils/example-source-file'

const props = defineProps<{
  example: ExamplePresentation
  preview: Component
}>()

const presentation = computed(() => {
  const { timeline, ...example } = props.example
  return example
})
// The example derives its data from the step alone, so playback can advance without end.
const step = ref(0)
const label = ref('')
const rate = ref(1)
const running = ref(false)
function next() {
  step.value += 1
}

watch([running, rate, step], ([playing], _, cleanup) => {
  if (!playing) return
  const timer = setTimeout(next, 1400 / rate.value)
  cleanup(() => clearTimeout(timer))
})
</script>

<template>
  <InternalExample v-bind="presentation">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="running" @click="next">다음 시점</UIButton>
      <InternalChartPlayback v-model:running="running" v-model:rate="rate" />
      <UIButton size="sm" variant="ghost" :disabled="step === 0" @click="step = 0">처음으로</UIButton>
    </template>
    <component :is="preview" v-model:label="label" :step />
    <template #footer>
      <output :aria-live="running ? 'off' : 'polite'">{{ label }}</output>
    </template>
  </InternalExample>
</template>
