<script setup lang="ts">
import { DisclosureRoot, type DisclosureRootProps, type DisclosureSlotProps } from '@sectile/vue/disclosure'
import { provide } from 'vue'
import { definedControlAttrs } from '../shared/control.attributes'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { disclosureUnmountOnExit } from './disclosure-presence'

const disclosureRecipe = defineRecipe({
  slots: { root: { class: 'ui-disclosure' } },
  variants: { appearance: attributeVariants('root', ['data-variant'], ['plain', 'outline']) },
  defaults: { appearance: 'plain' },
})

const { variant = 'plain', modelValue = undefined, unmountOnExit = false, ...rootProps } = defineProps<
  DisclosureRootProps & { variant?: 'plain' | 'outline'; unmountOnExit?: boolean }
>()
provide(disclosureUnmountOnExit, () => unmountOnExit)

defineEmits<{ 'update:modelValue': [open: boolean] }>()
defineSlots<{ default?(state: DisclosureSlotProps): unknown }>()
</script>

<template>
  <DisclosureRoot
    v-bind="{ ...definedControlAttrs({ ...rootProps, modelValue }), ...disclosureRecipe({ appearance: variant }).root }"
    @update:model-value="$emit('update:modelValue', $event)"
    v-slot="state"
  >
    <slot v-bind="state" />
  </DisclosureRoot>
</template>

<style scoped>
.ui-disclosure[data-variant="outline"] {
  --ui-expandable-radius: var(--ui-radius-md);

  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-expandable-radius);
}

:where(.ui-disclosure[data-variant="outline"]) {
  background-color: var(--ui-color-surface);
}

.ui-disclosure[data-variant="outline"]:has(> :deep(.ui-disclosure-trigger)) {
  inline-size: 26rem;
  max-inline-size: 100%;
  min-inline-size: 0;
}
</style>
