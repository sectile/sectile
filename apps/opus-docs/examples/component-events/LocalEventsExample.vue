<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";
import ProjectChoice from "./ProjectChoice.vue";

const expanded = ref(false);
const selected = ref("");
const handlers = defineComponentHandlers(ProjectChoice, {
  "onUpdate:expanded"(open) {
    expanded.value = open;
  },
  "onSelect:project"({ value: project }) {
    selected.value = project;
    expanded.value = false;
  },
});
</script>

<template>
  <div class="ui-field">
    <ProjectChoice :expanded="expanded" v-bind="handlers" />
    <output>{{ selected || "선택 전" }}</output>
  </div>
</template>
