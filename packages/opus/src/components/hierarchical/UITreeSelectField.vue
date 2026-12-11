<script setup lang="ts">
import { TreeSelectInput } from '@sectile/vue/tree-select'
import { computed } from 'vue'
import UIFieldClear from '../clear/UIFieldClear.vue'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { defineRecipe } from '../shared/recipe-variants'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ selected?: boolean; asChild?: boolean; size?: ControlSize | undefined }>()
const sizeAttrs = computed(() => controlRecipe({ size: props.size }).root)

const treeSelectFieldRecipe = defineRecipe({
  slots: { root: { class: 'opus-tree-select-field' } },
  variants: { selection: { hasValue: { root: { 'data-has-selection': 'true' } } } },
})
</script>

<template>
  <div v-bind="{ ...treeSelectFieldRecipe({ selection: selected ? 'hasValue' : undefined }).root, ...sizeAttrs }">
    <TreeSelectInput v-bind="{ ...$attrs, ...sizeAttrs }" :as-child="asChild"><slot /></TreeSelectInput>
    <UIFieldClear v-if="!asChild" />
    <UIOpeningIcon class="opus-tree-select-field__indicator" />
  </div>
</template>
