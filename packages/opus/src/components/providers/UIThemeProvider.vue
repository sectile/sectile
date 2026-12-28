<script lang="ts">
import { useHostDirection } from '@sectile/vue/host-provider'
import { defineComponent, h } from 'vue'
import { useThemeScope } from '../../styles/theme.runtime'

const ThemePortalBoundary = defineComponent({
  name: 'ThemePortalBoundary',
  inheritAttrs: false,
  setup(_, { slots }) {
    const scope = useThemeScope()
    const direction = useHostDirection()
    return () => scope
      ? h('div', {
          class: 'opus-theme-portal', 'data-opus-theme': scope.id, 'data-opus-color-scheme': scope.scheme.value, 'data-opus-density': scope.density.value,
          dir: direction.value, style: scope.style.value,
        }, slots['default']?.())
      : slots['default']?.()
  },
})
</script>

<script setup lang="ts">
import { provideHostPortal } from '@sectile/vue/host-provider'
import { Primitive, type PrimitiveAs } from '@sectile/vue/primitive'
import { computed, nextTick, provide, useId, watch } from 'vue'
import { holdFades, observeColorScheme } from '../../styles/color-scheme.runtime'
import { themePalettes, themeScope, themeStyle, type ThemeDefinition } from '../../styles/theme.runtime'

const props = withDefaults(defineProps<{
  theme?: ThemeDefinition | undefined
  as?: PrimitiveAs
  asChild?: boolean
}>(), { as: 'div' })
defineSlots<{ default?(): unknown }>()
const parent = useThemeScope()
const id = useId()
const scheme = computed(() => props.theme?.colorScheme ?? parent?.scheme.value)
const density = computed(() => props.theme?.density ?? parent?.density.value)
const palettes = computed(() => themePalettes(props.theme, parent?.palettes.value))
const style = computed(() => themeStyle(palettes.value))
provide(themeScope, { id, scheme, density, palettes, style })
provideHostPortal(ThemePortalBoundary)
// A changed preference of the system changes the colors of the page without a render.
observeColorScheme()
// The scopes below and the open portals take the change in the same flush, which this tick ends.
watch([scheme, style], () => { void nextTick(holdFades()) })
</script>

<template>
  <Primitive :as="as" :as-child="asChild" :data-opus-theme="id" :data-opus-color-scheme="props.theme?.colorScheme" :data-opus-density="props.theme?.density" :style="style"><slot /></Primitive>
</template>

<style>
/* A scope states its text again, because a color, a font and a size that are inherited keep the values of the scope around it. */
:where([data-opus-theme]) {
  color: var(--opus-color-text);
  font: var(--opus-font-weight-regular) var(--opus-font-size-body)/var(--opus-line-height-body) var(--opus-font-sans);
}

.opus-theme-portal { display: contents; }
</style>
