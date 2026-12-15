<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Grid from './data-grid-details.vue'

defineOptions({ inheritAttrs: false })

// The grid exposes its controller, and the button that opens or closes every detail row is bound to it.
const grid = useTemplateRef('grid')
</script>

<template>
  <div class="host">
    <UITabularExpandAll v-if="grid?.grid" :controller="grid.grid" target="details" />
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
