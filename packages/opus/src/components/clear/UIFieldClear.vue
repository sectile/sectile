<script setup lang="ts">
import { nextTick } from "vue";
import { defineComponentHandlers } from "../../component-handlers";
import UIClearButton from "./UIClearButton.vue";
import { useFieldClear } from "./clearable";
import { resolveClearFocus } from "./clear-focus";

defineProps<{ label?: string; text?: boolean; footer?: boolean }>();
const context = useFieldClear();
const visible = context?.visible;
const label = context?.label;
const clearHandlers = defineComponentHandlers(UIClearButton, {
  async onClick(event) {
    if (!context) return;
    const restoreFocus = resolveClearFocus(event);
    context.clear();
    await nextTick();
    restoreFocus();
  },
});
</script>

<template>
  <div v-if="visible && footer" class="ui-clearable-footer">
    <UIClearButton :label="$props.label ?? label" v-bind="clearHandlers" />
  </div>
  <UIClearButton v-else-if="visible" :label="$props.label ?? label" :text="text" v-bind="clearHandlers" />
</template>
