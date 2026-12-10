<script setup lang="ts" generic="Input extends object = Record<string, unknown>, Output extends object = Input">
import { FormRoot, type FormCompositionDiagnostic, type FormRootProps, type FormRootSlotProps, type FormState, type FormSubmitHandler } from '@sectile/vue/form'
import { useTemplateRef } from 'vue'
import { omitComponentListeners } from '../../component.events'
import { createTransitionReporter, observeTransitionChange, type StateTransitionContext, type TransitionHandler } from '../../component-transitions'
import { definedControlAttrs } from '../shared/control.attributes'
import type { FormSubmissionHandler } from './form.contracts'

defineOptions({ inheritAttrs: false })
type Transitions = { state: StateTransitionContext<FormState | undefined, 'form'> & { readonly current: FormState } }
const { layout = 'vertical', submit, transition, ...formProps } = defineProps<Omit<FormRootProps<Input, Output>, 'onSubmit'> & {
  layout?: 'vertical' | 'horizontal'
  transition?: TransitionHandler<Transitions>
  submit?: FormSubmissionHandler<Output>
}>()
const emit = defineEmits<{
  submit: [event: SubmitEvent]
  reset: [context: Record<string, never>]
  diagnosticsChange: [diagnostics: readonly FormCompositionDiagnostic[]]
}>()
const submitValues: FormSubmitHandler<Output> = event => submit?.({ value: event.values, detail: { event } })
// FormRoot has no capture listener prop, so this one reaches the native form and receives its SubmitEvent.
function forwardSubmit(event: SubmitEvent) {
  if (event.target === event.currentTarget) emit('submit', event)
}
const report = createTransitionReporter<Transitions>(() => transition)
const stateChanged = observeTransitionChange<FormState | undefined, 'form'>(undefined, 'form')
function reportState(value: FormState) {
  const context = stateChanged(value)
  if (context) report({ name: 'state', ...context, current: value })
}
const root = useTemplateRef<InstanceType<typeof FormRoot>>('root')
defineExpose({ root })
defineSlots<{
  default?(state: FormRootSlotProps): unknown
}>()
</script>

<template>
  <FormRoot v-bind="{ ...omitComponentListeners($attrs, 'onReset', 'onStateChange'), ...definedControlAttrs(formProps), ...(submit ? { onSubmit: submitValues } : {}), onSubmitCapture: forwardSubmit }"
    ref="root" v-slot="state" class="ui-form" :data-layout="layout"
    @reset="emit('reset', {})" @state-change="reportState"
    @diagnostics-change="emit('diagnosticsChange', $event)">
    <slot v-bind="state" />
  </FormRoot>
</template>

<style scoped>
.ui-form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--ui-space-md);
  inline-size: var(--ui-form-max-inline-size, 100%);
  max-inline-size: 100%;
  min-inline-size: 0;
  margin: 0;
}

.ui-form > :deep([data-scope="form"][data-part="configuration-message"]) {
  color: var(--ui-color-danger);
  font-size: var(--ui-font-size-body-sm);
  overflow-wrap: anywhere;
}
</style>
