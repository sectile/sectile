<script setup lang="ts">
import { DisclosureRoot, type DisclosureRootProps, type DisclosureSlotProps } from '@sectile/vue/disclosure'
import { provide } from 'vue'
import { definedProps } from '../shared/control.attributes'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { disclosureUnmountOnExit } from './disclosure-presence'

const disclosureRecipe = defineRecipe({
  slots: { root: { class: 'opus-disclosure' } },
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
    v-bind="{ ...definedProps({ ...rootProps, modelValue }), ...disclosureRecipe({ appearance: variant }).root }"
    @update:model-value="$emit('update:modelValue', $event)"
    v-slot="state"
  >
    <slot v-bind="state" />
  </DisclosureRoot>
</template>

<style scoped>
.opus-disclosure[data-variant="outline"] {
  --opus-expandable-radius: var(--opus-radius-lg);
  --opus-preferred-width: 26rem;
  --opus-preferred-frame: 2px;

  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-expandable-radius);
}

:where(.opus-disclosure[data-variant="outline"]) {
  background-color: var(--opus-color-raised);
}</style>
