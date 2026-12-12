<script setup lang="ts">
import { createInternalDriveTree, flattenInternalDriveTree } from '~/data/internal-subjects'
import Example from '../sources/tree-grid-headers.vue'

// Two levels keep the example to what the header parts show.
const rows = flattenInternalDriveTree(createInternalDriveTree()).filter(row => row.depth <= 1)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :rows />
  </InternalExample>
</template>
