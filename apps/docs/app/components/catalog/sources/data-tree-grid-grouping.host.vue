<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import Tree, { labels } from './data-tree-grid-grouping.vue'

defineOptions({ inheritAttrs: false })

// The tree grid exposes its controller. The group path and the visibility list in the toolbar are bound to it.
const tree = useTemplateRef('tree')
const groups = computed(() => tree.value?.tree.snapshot.value.tabular.state.query.groups ?? [])

// Every column has a menu with a hide item, so the toolbar lists them all to bring a hidden one back.
const columns = Object.entries(labels).map(([id, label]) => ({ id, label }))

defineExpose({ groups })
</script>

<template>
  <div class="host">
    <div class="toolbar">
      <UITabularGroupPath v-if="tree?.tree" :groups :controller="tree.tree" :labels />
      <UITabularColumnVisibility v-if="tree?.tree" :controller="tree.tree" :columns />
    </div>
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

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
}
</style>
