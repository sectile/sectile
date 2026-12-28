<script setup lang="ts">
import { TreeSelectInput, TreeSelectValue } from '@sectile/vue/tree-select'
import { computed, useId, useTemplateRef } from 'vue'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import UIControlEdges from '../clear/UIControlEdges.vue'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import { fieldFrameRecipe, type ControlSize, type FieldVariant } from '../shared/control.style'

defineOptions({ inheritAttrs: false })
const props = defineProps<ControlEdgeProps & {
  selection: string | null
  placeholder: string
  open: boolean
  size?: ControlSize | undefined
  variant?: FieldVariant | undefined
}>()
defineSlots<ControlEdgeSlots>()
const inputAttrs = computed(() => fieldFrameRecipe({ size: props.size, appearance: props.variant }).root)
const valueID = useId()
const field = useTemplateRef<InstanceType<typeof UIControlEdges>>('field')
const frame = computed(() => (field.value?.$el as HTMLElement | undefined) ?? null)
</script>

<template>
  <UIControlEdges ref="field" class="opus-tree-select-field" :size="size" :icon="icon" :trailing-icon="trailingIcon">
    <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
    <!-- The input holds the text of the search. While a person searches, the choice stands where the hint would. -->
    <TreeSelectInput
      v-bind="{ ...$attrs, ...inputAttrs }"
      :placeholder="selection ?? placeholder"
      :aria-describedby="[$attrs['aria-describedby'], selection !== null && valueID].filter(Boolean).join(' ') || undefined"
    />
    <TreeSelectValue v-slot="{ label }" :id="valueID" class="opus-tree-select-value">
      <!-- The rows of an open popup show the names, and the first Escape is for the popup. -->
      <UIOverflowText :text="label ?? undefined" :trigger="frame" :disabled="open" />
    </TreeSelectValue>
    <template v-if="$slots['trailing']" #trailing><slot name="trailing" /></template>
    <template #opener><UIOpeningIcon /></template>
  </UIControlEdges>
</template>
