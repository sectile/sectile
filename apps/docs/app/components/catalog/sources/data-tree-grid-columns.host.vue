<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Tree, { columns } from './data-tree-grid-columns.vue'

defineOptions({ inheritAttrs: false })

// The tree grid exposes its controller, and the visibility list in the toolbar is bound to it.
const tree = useTemplateRef('tree')
</script>

<template>
  <div class="host">
    <UITabularColumnVisibility v-if="tree?.tree" :controller="tree.tree" :columns />
    <Tree ref="tree" v-bind="$attrs as unknown as InstanceType<typeof Tree>['$props']" />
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
