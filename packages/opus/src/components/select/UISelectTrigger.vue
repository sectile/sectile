<script setup lang="ts">
import { SelectTrigger } from '@sectile/vue/select'
import { mergeProps } from 'vue'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { fieldRecipe } from '../shared/control.style'
import UIPopupTriggerContent from '../overlay/UIPopupTriggerContent.vue'
import { definedProps } from '../shared/control.attributes'
import { useMessages } from '../shared/opus.messages'
import UIControlEdges from '../clear/UIControlEdges.vue'
import UISelectValue from './UISelectValue.vue'
import { useSelectContext, type SelectOption } from './select.context'
import { selectMessages } from './select.messages'

defineOptions({ inheritAttrs: false })
defineProps<ControlEdgeProps & { variant?: 'outline' | 'soft' | undefined }>()
defineSlots<ControlEdgeSlots & {
  value?(scope: { value: string | null; option: SelectOption | undefined }): unknown
}>()

const { uid, triggerID, readonly, size, aria } = useSelectContext()
const messages = useMessages('select', selectMessages)
const labelID = `${uid}-label`
const valueId = `${uid}-value`

function triggerLabel(attrs: Record<string, unknown>) {
  return aria.value.label ?? attrs['aria-label']
}

function triggerBindings(attrs: Record<string, unknown>) {
  const labelledBy = aria.value.labelledby ?? attrs['aria-labelledby'] ?? (triggerLabel(attrs) ? labelID : undefined)
  return definedProps({
    ...attrs,
    id: triggerID.value ?? attrs['id'],
    'aria-labelledby': labelledBy ? `${labelledBy} ${valueId}` : undefined,
    'aria-describedby': [aria.value.describedby, attrs['aria-describedby']].filter(Boolean).join(' ') || undefined,
    'aria-invalid': aria.value.invalid ?? attrs['aria-invalid'],
    'aria-errormessage': aria.value.errorMessage ?? attrs['aria-errormessage'],
    'aria-description': attrs['aria-description'] ?? (readonly.value ? messages.value.readonly : undefined),
  })
}
</script>

<template>
  <UIControlEdges own-opener :size="size" :icon="icon" :trailing-icon="trailingIcon">
    <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
    <SelectTrigger
      v-bind="mergeProps(triggerBindings($attrs), fieldRecipe({ layout: 'popup', size, appearance: variant }).root)"
      class="opus-select-trigger"
      :data-opus-readonly="readonly || undefined"
    >
      <span v-if="triggerLabel($attrs)" :id="labelID" hidden>{{ triggerLabel($attrs) }}</span>
      <UIPopupTriggerContent :hide-indicator="readonly">
        <UISelectValue>
          <template v-if="$slots['value']" #default="scope">
            <slot name="value" v-bind="scope" />
          </template>
        </UISelectValue>
      </UIPopupTriggerContent>
    </SelectTrigger>
    <template v-if="$slots['trailing']" #trailing><slot name="trailing" /></template>
  </UIControlEdges>
</template>
