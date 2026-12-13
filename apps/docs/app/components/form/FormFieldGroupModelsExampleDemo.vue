<script setup lang="ts">
import { computed } from 'vue'

const hours = defineModel<string>('hours', { default: '09' })

const minutes = defineModel<string>('minutes', { default: '30' })

const time = computed({
  get: () => ({ hours: hours.value, minutes: minutes.value }),
  set: (next) => {
    hours.value = next.hours
    minutes.value = next.minutes
  },
})
</script>

<template>
  <UIForm>
    <UIFormFieldGroup v-model="time" label="시작 시각" name="time" v-slot="{ field }">
      <label>시 <UITextField v-model="hours" :name="field('hours').name" inputmode="numeric" placeholder="00–23" /></label>
      <label>분 <UITextField v-model="minutes" :name="field('minutes').name" inputmode="numeric" placeholder="00–59" /></label>
    </UIFormFieldGroup>
  </UIForm>
</template>
