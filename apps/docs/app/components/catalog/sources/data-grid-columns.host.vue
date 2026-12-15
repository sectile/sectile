<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Grid, { columns } from './data-grid-columns.vue'

defineOptions({ inheritAttrs: false })

// The grid exposes its controller, and the visibility list in the toolbar is bound to it.
const grid = useTemplateRef('grid')
</script>

<template>
  <div class="host">
    <UITabularColumnVisibility v-if="grid?.grid" :controller="grid.grid" :columns />
    <Grid ref="grid" v-bind="$attrs as unknown as InstanceType<typeof Grid>['$props']" />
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
