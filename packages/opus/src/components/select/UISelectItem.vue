<script setup lang="ts">
import { SelectedIcon } from '../shared/icons'
import { SelectItem, SelectItemIndicator, SelectItemText } from '@sectile/vue/select'
import { useId, type Component } from 'vue'
import { defineStyleRecipe } from '../../styles/style-recipe'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { roleAttributes } from '../../styles/style-roles'
import { useSelectContext } from './select.context'

const rowStyle = defineStyleRecipe({ slots: { root: { role: 'choice-row', slot: 'root' } } })

defineProps<{
  value: string
  label: string
  description?: string | undefined
  disabled?: boolean | undefined
  icon?: Component | undefined
}>()
defineSlots<{ leading?(state: { selected: boolean; disabled: boolean }): unknown }>()
const id = useId()
const { readonly } = useSelectContext()
</script>

<template>
  <SelectItem
    :value="value"
    :disabled="disabled"
    :aria-label="label"
    :aria-describedby="description ? id : undefined"
    as-child
    v-slot="state"
  >
    <div v-bind="rowStyle(undefined, { root: { disabled: state.disabled, selected: state.selected, readonly } }).root">
      <span v-if="icon || $slots['leading']" v-bind="roleAttributes('choice-row', 'leading')" aria-hidden="true">
        <slot name="leading" :selected="state.selected" :disabled="state.disabled"><UIItemIcon v-if="icon" :icon="icon" /></slot>
      </span>
      <span v-bind="roleAttributes('choice-row', 'copy')">
        <SelectItemText v-bind="roleAttributes('choice-row', 'label')">{{ label }}</SelectItemText>
        <span v-if="description" :id="id" v-bind="roleAttributes('choice-row', 'description')">{{ description }}</span>
      </span>
      <SelectItemIndicator v-bind="roleAttributes('choice-row', 'indicator')" force-present>
        <SelectedIcon aria-hidden="true" />
      </SelectItemIndicator>
    </div>
  </SelectItem>
</template>
