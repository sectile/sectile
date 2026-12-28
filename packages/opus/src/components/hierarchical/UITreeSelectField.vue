<script setup lang="ts">
import { TreeSelectInput, TreeSelectValue } from '@sectile/vue/tree-select'
import { computed, useId, useTemplateRef } from 'vue'
import UIFieldClear from '../clear/UIFieldClear.vue'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import { controlRecipe, fieldFrameRecipe, type ControlSize, type FieldVariant } from '../shared/control.style'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ selection: string | null; placeholder: string; open: boolean; size?: ControlSize | undefined; variant?: FieldVariant | undefined }>()
const sizeAttrs = computed(() => controlRecipe({ size: props.size }).root)
const inputAttrs = computed(() => fieldFrameRecipe({ size: props.size, appearance: props.variant }).root)
const valueID = useId()
const field = useTemplateRef<HTMLElement>('field')
</script>

<template>
  <div ref="field" class="opus-tree-select-field" v-bind="sizeAttrs">
    <!-- The input holds the text of the search. While a person searches, the choice stands where the hint would. -->
    <TreeSelectInput
      v-bind="{ ...$attrs, ...inputAttrs }"
      :placeholder="selection ?? placeholder"
      :aria-describedby="[$attrs['aria-describedby'], selection !== null && valueID].filter(Boolean).join(' ') || undefined"
    />
    <TreeSelectValue v-slot="{ label }" :id="valueID" class="opus-tree-select-value">
      <!-- The rows of an open popup show the names, and the first Escape is for the popup. -->
      <UIOverflowText :text="label ?? undefined" :trigger="field" :disabled="open" />
    </TreeSelectValue>
    <UIFieldClear />
    <UIOpeningIcon class="opus-tree-select-field__indicator" />
  </div>
</template>
