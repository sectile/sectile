<script setup lang="ts" generic="Input extends object = Record<string, unknown>, Output extends object = Input">
import { FormRoot, type FormCompositionDiagnostic, type FormRootProps, type FormRootSlotProps, type FormState } from '@sectile/vue/form'
import { useTemplateRef } from 'vue'
import { definedProps } from '../shared/control.attributes'
import type { FormSubmissionHandler } from './form.contracts'

defineOptions({ inheritAttrs: false })
const { layout = 'vertical', submit, ...formProps } = defineProps<Omit<FormRootProps<Input, Output>, 'onSubmit'> & {
  layout?: 'vertical' | 'horizontal'
  submit?: FormSubmissionHandler<Output>
}>()
const emit = defineEmits<{
  submit: [event: SubmitEvent]
  reset: []
  stateChange: [state: FormState]
  diagnosticsChange: [diagnostics: readonly FormCompositionDiagnostic[]]
}>()
// FormRoot has no capture listener prop, so this one reaches the native form and receives its SubmitEvent.
function forwardSubmit(event: SubmitEvent) {
  if (event.target === event.currentTarget) emit('submit', event)
}
const root = useTemplateRef<InstanceType<typeof FormRoot>>('root')
defineExpose({ root })
defineSlots<{
  default?(state: FormRootSlotProps): unknown
}>()
</script>

<template>
  <FormRoot v-bind="{ ...$attrs, ...definedProps(formProps), ...(submit ? { onSubmit: submit } : {}), onSubmitCapture: forwardSubmit }"
    ref="root" v-slot="state" class="opus-form" :data-layout="layout"
    @reset="emit('reset')" @state-change="emit('stateChange', $event)"
    @diagnostics-change="emit('diagnosticsChange', $event)">
    <slot v-bind="state" />
  </FormRoot>
</template>

<style scoped>
.opus-form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--opus-space-md);
  inline-size: var(--opus-form-max-inline-size, 100%);
  max-inline-size: 100%;
  min-inline-size: 0;
  margin: 0;
}

.opus-form > :deep([data-scope="form"][data-part="configuration-message"]) {
  color: var(--opus-color-danger);
  font-size: var(--opus-font-size-body-sm);
  overflow-wrap: anywhere;
}
</style>
