<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Table from './data-table-detail-state.vue'

defineOptions({ inheritAttrs: false })

// The table exposes its controller, and the button that opens or closes every detail row is bound to it.
const table = useTemplateRef('table')
</script>

<template>
  <div class="host">
    <UITabularExpandAll v-if="table?.table" :controller="table.table" target="details" />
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
