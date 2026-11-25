<script setup lang="ts" generic="ID extends string">
import { SequenceReorderRoot, type ReorderRootSlotProps, type SequenceReorderRootProps } from "@sectile/vue/reorder";
import { useReorderSelection, type ReorderInteractionChange } from "./reorder-selection";

const props = defineProps<SequenceReorderRootProps<ID> & { multiple?: boolean }>();
const selected = defineModel<readonly ID[]>("selected", { default: () => [] });
const emit = defineEmits<{
  "update:items": [items: readonly NoInfer<ID>[]];
  "interaction-change": [change: ReorderInteractionChange<NoInfer<ID>>];
}>();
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
    @interaction-change="emit('interaction-change', $event)"
    v-slot="state"
  >
    <slot v-bind="state" />
  </SequenceReorderRoot>
</template>
