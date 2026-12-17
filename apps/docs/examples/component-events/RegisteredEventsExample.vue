<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ref } from 'vue'

const emit = defineEmits<{ trace: [step: 'expand' | 'collapse' | 'project', detail: string] }>()
const expanded = ref(false)
const projectHandlers = defineComponentHandlers('ProjectChoice', {
  'select'({ value: project }) {
    expanded.value = false
    emit('trace', 'project', `value: ${project} / 목록 닫힘`)
  },
})

function traceExpanded(open: boolean) {
  emit('trace', open ? 'expand' : 'collapse', `${open} / ${open ? '목록 열림' : '목록 닫힘'}`)
}
</script>

<template>
  <ProjectChoice v-model:expanded="expanded" v-bind="projectHandlers" @update:expanded="traceExpanded" />
</template>
