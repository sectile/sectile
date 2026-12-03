<script setup lang="ts" generic="ID extends string">
import { SequenceReorderRoot, type ReorderRootSlotProps, type SequenceReorderRootProps } from "@sectile/vue/reorder";
import { omitComponentListeners } from "../../component-events";
import { observeReorderInteraction, useReorderSelection, type ReorderInteractionTransitionContext } from "./reorder-selection";

defineOptions({ inheritAttrs: false });
const props = defineProps<SequenceReorderRootProps<ID> & { multiple?: boolean }>();
const selected = defineModel<readonly ID[]>("selected", { default: () => [] });
const emit = defineEmits<{
  "update:items": [items: readonly NoInfer<ID>[]];
  "change:interaction": [context: ReorderInteractionTransitionContext<NoInfer<ID>>];
}>();
const reportInteraction = observeReorderInteraction<ID>(context => emit("change:interaction", context));
defineSlots<{
  default?(state: ReorderRootSlotProps<ID>): unknown;
}>();

const selectedSources = useReorderSelection({
  multiple: () => props.multiple ?? false,
  locked: () => props.disabled ?? false,
  contains: id => props.items.includes(id),
  selected,
});
</script>

<template>
  <SequenceReorderRoot
    v-bind="omitComponentListeners($attrs, 'onInteractionChange')"
    :items="items"
    :controlled="controlled"
    :getSourceIDs="getSourceIDs ?? selectedSources"
    :as="as"
    :as-child="asChild"
    :disabled="disabled"
    :handle-only="handleOnly"
    :label="label"
    :orientation="orientation"
    :role-description="roleDescription"
    :keyboard-mode="keyboardMode ?? (multiple ? 'preview' : undefined)"
    @update:items="emit('update:items', $event)"
    @interaction-change="reportInteraction"
    v-slot="state"
  >
    <slot v-bind="state" />
  </SequenceReorderRoot>
</template>
