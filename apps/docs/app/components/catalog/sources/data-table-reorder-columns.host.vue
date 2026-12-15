<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Table, { labels } from './data-table-reorder-columns.vue'

defineOptions({ inheritAttrs: false })

// The column menu can hide a column, so the toolbar lists them all to bring a hidden one back.
const columns = Object.entries(labels).map(([id, label]) => ({ id, label }))
const table = useTemplateRef('table')
</script>

<template>
  <div class="host">
    <UITabularColumnVisibility v-if="table?.table" :controller="table.table" :columns />
    <Table ref="table" v-bind="$attrs" />
  </div>
</template>

<style scoped>
.host {
  display: grid;
  gap: var(--opus-space-md);
}

.host > :not(:last-child) {
  justify-self: start;
}
</style>
