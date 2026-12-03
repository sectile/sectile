<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";
import ProjectChoice from "./ProjectChoice.vue";

const emit = defineEmits<{ trace: [step: "expanded" | "project", detail: string] }>();
const expanded = ref(false);
const handlers = defineComponentHandlers(ProjectChoice, {
  "update:expanded"(open) {
    expanded.value = open;
    emit("trace", "expanded", `${open} / ${open ? "목록 열림" : "목록 닫힘"}`);
  },
  "select:project"({ value: project }) {
    expanded.value = false;
    emit("trace", "project", `value: ${project} / 목록 닫힘`);
  },
});
</script>

<template>
  <ProjectChoice :expanded="expanded" v-bind="handlers" />
</template>
