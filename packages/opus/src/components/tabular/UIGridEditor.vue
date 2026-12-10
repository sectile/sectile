<script setup lang="ts">
import { useNativeInputFormControl } from '@sectile/vue/form'
import { GridEditor } from '@sectile/vue/grid'
import { nextTick, useTemplateRef } from 'vue'
import { definedProps, useInputState, type FormControlProps } from '../shared/control.attributes'

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'for' })
const props = withDefaults(defineProps<FormControlProps & {
  readonly?: boolean | undefined
  disabled?: boolean | undefined
  placeholder?: string
}>(), {
  readonly: undefined,
  disabled: undefined,
  required: undefined,
})
const value = defineModel<string>({ required: true })
const input = useTemplateRef<HTMLInputElement>('input')
const { readonly, disabled, attrs } = useInputState(props)
const field = useNativeInputFormControl(input, {
  reset() { void nextTick(() => { if (input.value) input.value.value = value.value }) },
})
</script>

<template>
  <GridEditor as-child>
    <input
      ref="input" v-model="value" class="ui-grid-editor" type="text" tabindex="-1"
      v-bind="{ ...field.controlProps.value, ...$attrs, ...definedProps({ name, form, required }), ...attrs }"
      :readonly="readonly" :disabled="disabled" :placeholder="placeholder"
    >
  </GridEditor>
</template>

<style scoped>
.ui-grid-editor {
  border: 0;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-input-state-surface, var(--ui-color-surface));
  color: var(--ui-input-state-ink, var(--ui-color-text));
  font: inherit;
}
</style>
