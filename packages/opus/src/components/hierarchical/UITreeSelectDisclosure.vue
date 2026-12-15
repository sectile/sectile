<script setup lang="ts">
import { TreeSelectDisclosure, type TreeSelectDisclosureProps } from '@sectile/vue/tree-select'
import type { TreeViewItemSlotProps } from '@sectile/vue/tree-view'
import { definedProps } from '../shared/control.attributes'
import { BranchIcon } from '../shared/icons'

const props = defineProps<TreeSelectDisclosureProps>()
defineSlots<{ default?(state: TreeViewItemSlotProps): unknown }>()
</script>

<template>
  <TreeSelectDisclosure v-bind="definedProps(props)" v-slot="state">
    <slot v-bind="state"><BranchIcon v-if="!asChild" aria-hidden="true" /></slot>
  </TreeSelectDisclosure>
</template>
