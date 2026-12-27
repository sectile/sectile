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
      ? h('div', { class: 'opus-theme-portal', 'data-opus-theme': scope.id, 'data-opus-color-scheme': scope.scheme.value, dir: direction.value, style: scope.style.value }, slots['default']?.())
      : slots['default']?.()
  },
})
</script>

<script setup lang="ts">
import { provideHostPortal } from '@sectile/vue/host-provider'
import { Primitive, type PrimitiveAs } from '@sectile/vue/primitive'
import { computed, provide, useId } from 'vue'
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
const palettes = computed(() => themePalettes(props.theme, parent?.palettes.value))
const style = computed(() => themeStyle(palettes.value))
provide(themeScope, { id, scheme, palettes, style })
provideHostPortal(ThemePortalBoundary)
</script>

<template>
  <Primitive :as="as" :as-child="asChild" :data-opus-theme="id" :data-opus-color-scheme="props.theme?.colorScheme" :style="style"><slot /></Primitive>
</template>

<style>
.opus-theme-portal { display: contents; }
</style>
