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
      ref="input" v-model="value" class="opus-grid-editor" type="text" tabindex="-1"
      v-bind="{ ...$attrs, ...field.controlProps.value, ...definedProps({ name, form, required }), ...attrs }"
      :readonly="readonly" :disabled="disabled" :placeholder="placeholder"
    >
  </GridEditor>
</template>

<style scoped>
.opus-grid-editor {
  border: 0;
  border-radius: var(--opus-radius-sm);
  background: var(--opus-input-state-surface, var(--opus-color-surface));
  color: var(--opus-input-state-ink, var(--opus-color-text));
  font: inherit;
}

.opus-grid-editor[aria-invalid="true"] {
  box-shadow: inset 0 -2px 0 var(--opus-color-danger-line);
}
</style>
