<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Tree from './data-tree-grid-details.vue'

defineOptions({ inheritAttrs: false })

// The tree grid exposes its controller, and the button that opens or closes every detail row is bound to it.
const tree = useTemplateRef('tree')
</script>

<template>
  <div class="host">
    <UITabularExpandAll v-if="tree?.tree" :controller="tree.tree" target="details" />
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
