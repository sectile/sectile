<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ref } from 'vue'

const expanded = ref(false)
const selected = ref<string>()
const projectHandlers = defineComponentHandlers('ProjectChoice', {
  'select'({ value: project }) {
    selected.value = project
    expanded.value = false
  },
})
</script>

<template>
  <ProjectChoice v-model:expanded="expanded" v-bind="projectHandlers" />
  <output>{{ selected ?? '선택한 프로젝트 없음' }}</output>
</template>
