<script setup lang="ts">
import { standaloneReference } from "~/data/standalone-references";

const { component, guide, parts } = defineProps<{ component: string; guide: string; parts: readonly string[] }>();
const reference = standaloneReference(guide, parts);
</script>

<template>
  <PlaygroundReference v-if="reference" :component v-bind="reference" />
</template>
