<script setup lang="ts">
import { ref } from 'vue'
import Example, { orientations } from './sources/multi-thumb-slider.vue'

const values = ref<readonly string[]>(['120', '340'])

const options = orientations.map(value => ({ value, label: value }))

const orientation = ref<string | null>('horizontal')

const rightToLeft = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="orientation">
        <UISelect v-model="orientation" :options="options" size="sm" :aria-labelledby="labelID" />
      </InternalExampleControl>
      <UISwitch v-model="rightToLeft" variant="outline" size="sm" label="오른쪽에서 왼쪽" />
    </template>
    <Example :orientation :right-to-left v-model:values="values" />
    <template #footer><output>선택 범위 <strong>{{ values.join(' – ') }}</strong></output></template>
  </InternalExample>
</template>
