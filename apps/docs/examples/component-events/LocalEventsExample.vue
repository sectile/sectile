<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ref } from 'vue'
import ProjectChoice from './ProjectChoice.vue'

const emit = defineEmits<{ trace: [step: 'expand' | 'collapse' | 'project', detail: string] }>()
const expanded = ref(false)
const handlers = defineComponentHandlers(ProjectChoice, {
  'update:expanded'(open) {
    expanded.value = open
    emit('trace', open ? 'expand' : 'collapse', `${open} / ${open ? '목록 열림' : '목록 닫힘'}`)
  },
  'select'({ value: project }) {
    expanded.value = false
    emit('trace', 'project', `value: ${project} / 목록 닫힘`)
  },
})
</script>

<template>
  <ProjectChoice :expanded="expanded" v-bind="handlers" />
</template>
