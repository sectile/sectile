<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Table, { columns } from './data-table-columns.vue'

defineOptions({ inheritAttrs: false })

// The table exposes its controller, and the visibility list in the toolbar is bound to it.
const table = useTemplateRef('table')
</script>

<template>
  <div class="host">
    <UITabularColumnVisibility v-if="table?.table" :controller="table.table" :columns />
    <Table ref="table" v-bind="$attrs as unknown as InstanceType<typeof Table>['$props']" />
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
