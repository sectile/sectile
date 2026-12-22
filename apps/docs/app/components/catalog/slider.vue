<script setup lang="ts">
import { ref } from 'vue'
import Example, { orientations } from './sources/slider.vue'

const value = ref('40')

const options = orientations.map(value => ({ value, label: value }))

const orientation = ref<string | null>('horizontal')

const readonly = ref(false)

const rightToLeft = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="orientation">
        <UISelect v-model="orientation" :options="options" size="sm" :aria-labelledby="labelID" />
      </InternalExampleControl>
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
      <UISwitch v-model="rightToLeft" variant="outline" size="sm" label="오른쪽에서 왼쪽" />
    </template>
    <Example :orientation :readonly :right-to-left v-model:value="value" />
    <template #footer><output>밝기 <strong>{{ value }}%</strong></output></template>
  </InternalExample>
</template>
