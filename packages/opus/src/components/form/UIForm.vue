<script setup lang="ts" generic="Input extends object = Record<string, unknown>, Output extends object = Input">
import { FormRoot, type FormRootProps, type FormRootSlotProps, type FormState, type FormSubmitEvent } from "@sectile/vue/form";
import { useTemplateRef } from "vue";
import { forwardComponentEvents, omitComponentListeners } from "../../component-events";
import { createTransitionReporter, observeTransitionChange, type StateTransitionContext, type TransitionHandler } from "../../component-transitions";
import type { FormSubmissionListener } from "./form-events";

defineOptions({ inheritAttrs: false });
type Transitions = { state: StateTransitionContext<FormState | undefined, "form"> & { readonly current: FormState } };
const { layout = "vertical", transition, ...formProps } = defineProps<Omit<FormRootProps<Input, Output>, "onSubmit"> & {
  layout?: "vertical" | "horizontal";
  transition?: TransitionHandler<Transitions>;
  "onSubmit:form"?: FormSubmissionListener<Output>;
}>();
const emit = defineEmits<{
  "reset:form": [context: Record<string, never>];
}>();
const forward = forwardComponentEvents({
  onSubmit: ["onSubmit:form", (event: FormSubmitEvent<Output>) => ({ value: event.values, detail: { event } })],
});
const report = createTransitionReporter<Transitions>(() => transition);
const stateChanged = observeTransitionChange<FormState | undefined, "form">(undefined, "form");
function reportState(value: FormState) {
  const context = stateChanged(value);
  if (context) report({ name: "state", ...context, current: value });
}
const root = useTemplateRef<InstanceType<typeof FormRoot>>("root");
defineExpose({ root });
defineSlots<{
  default?(state: FormRootSlotProps): unknown;
}>();
</script>

<template>
  <FormRoot ref="root" v-bind="forward({ ...omitComponentListeners($attrs, 'onReset', 'onStateChange'), ...formProps }) as FormRootProps<Input, Output>" v-slot="state" class="ui-form" :data-layout="layout"
    @reset="emit('reset:form', {})" @state-change="reportState">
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
</style>
