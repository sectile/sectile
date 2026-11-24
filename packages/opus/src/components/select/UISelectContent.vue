<script setup lang="ts">
import { attributeVariants, defineRecipe } from "../define-recipe";
import { SelectContent, SelectViewport } from "@sectile/vue/select";
import { useTemplateRef, type ComponentPublicInstance } from "vue";
import { useOverlayLayoutMotion } from "../catalog/useOverlayLayoutMotion";
import { actionElement } from "../headless/action-source";
import UISelectItem from "./UISelectItem.vue";
import { useSelectContext, type UISelectOption } from "./select-context";

defineProps<{ width?: "fit" | "trigger" }>();
const selectContentRecipe = defineRecipe({
  slots: { root: { class: "ui-select-content" } },
  variants: { width: attributeVariants("root", ["data-width"], ["fit", "trigger"]) },
  defaults: { width: "fit" },
});
defineSlots<{ "option-leading"?(state: { option: UISelectOption }): unknown }>();

const { options } = useSelectContext();
const viewport = useTemplateRef<ComponentPublicInstance>("viewport");
const surface = () => actionElement(viewport.value);
useOverlayLayoutMotion(() => surface()?.parentElement, surface, { trackAnchor: true });
</script>

<template>
  <SelectContent v-bind="selectContentRecipe({ width }).root">
    <SelectViewport ref="viewport" class="ui-select-content__viewport ui-scrollbar">
      <UISelectItem v-for="option in options" :key="option.value" v-bind="option">
        <template v-if="$slots['option-leading']" #leading>
          <slot name="option-leading" :option="option" />
        </template>
      </UISelectItem>
    </SelectViewport>
  </SelectContent>
</template>

<style scoped>
.ui-select-content {
  overflow: clip;
}

.ui-select-content[data-width="trigger"] {
  --ui-popup-width: var(--ui-popup-anchor-width);
  --ui-popup-max-width: var(--ui-popup-available-width);
}

.ui-select-content__viewport {
  max-block-size: max(0px, calc(var(--ui-popup-max-height) - var(--ui-popup-padding) * 2 - 2px));
  overflow-y: auto;
  overscroll-behavior: contain;
}
</style>
