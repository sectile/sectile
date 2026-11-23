<script setup lang="ts">
import { SelectTrigger } from "@sectile/vue/select";
import { mergeProps } from "vue";
import { fieldRecipe } from "../control-recipes";
import UIControlClearFrame from "../clear/UIControlClearFrame.vue";
import UIPopupTriggerContent from "../catalog/UIPopupTriggerContent.vue";
import { definedControlAttrs } from "../control-attrs";
import UISelectValue from "./UISelectValue.vue";
import { useSelectContext, type UISelectOption } from "./select-context";

defineOptions({ inheritAttrs: false });
defineProps<{ variant?: "outline" | "soft" }>();
defineSlots<{
  value?(scope: { value: string | null; option: UISelectOption | undefined }): unknown;
}>();

const { uid, triggerId, readonly, size, aria } = useSelectContext();
const valueId = `${uid}-value`;

function triggerBindings(attrs: Record<string, unknown>) {
  return definedControlAttrs({
    ...attrs,
    id: triggerId.value ?? attrs.id,
    "aria-labelledby": aria.value.labelledby ? `${aria.value.labelledby} ${valueId}` : attrs["aria-labelledby"],
    "aria-describedby": [
      aria.value.describedby,
      attrs["aria-describedby"],
      aria.value.label && !aria.value.labelledby && valueId,
    ].filter(Boolean).join(" ") || undefined,
    "aria-invalid": aria.value.invalid ?? attrs["aria-invalid"],
    "aria-errormessage": aria.value.errorMessage ?? attrs["aria-errormessage"],
    "aria-description": attrs["aria-description"] ?? (readonly.value ? "읽기 전용" : undefined),
  });
}
</script>

<template>
  <UIControlClearFrame indicator :size="size">
    <SelectTrigger
      v-bind="mergeProps(triggerBindings($attrs), fieldRecipe({ layout: 'popup', size, appearance: variant }).root)"
      class="ui-select-trigger"
      :data-ui-readonly="readonly || undefined"
    >
      <UIPopupTriggerContent :hide-indicator="readonly">
        <UISelectValue>
          <template v-if="$slots.value" #default="scope">
            <slot name="value" v-bind="scope" />
          </template>
        </UISelectValue>
      </UIPopupTriggerContent>
    </SelectTrigger>
  </UIControlClearFrame>
</template>

<style scoped>
.ui-select-trigger {
  inline-size: 100%;
  min-inline-size: 4.75rem;
}
</style>
