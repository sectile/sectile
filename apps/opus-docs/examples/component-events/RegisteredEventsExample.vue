<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui"
import { ref } from "vue"

const expanded = ref(false)
const selected = ref("")
const projectHandlers = defineComponentHandlers("ProjectChoice", {
  "onSelect:project"({ value: project }) {
    selected.value = project
    expanded.value = false
  },
})
</script>

<template>
  <div class="ui-field">
    <ProjectChoice v-model:expanded="expanded" v-bind="projectHandlers" />
    <output>{{ selected || "선택 전" }}</output>
  </div>
</template>
