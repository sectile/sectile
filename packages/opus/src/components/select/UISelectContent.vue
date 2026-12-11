<script setup lang="ts">
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { SelectContent, SelectViewport } from '@sectile/vue/select'
import { useTemplateRef } from 'vue'
import { useOverlayLayoutMotion } from '../overlay/overlay-layout.motion'
import { useOverlayOwnerStyle } from '../overlay/overlay-layer.style'
import { roleAttributes } from '../../styles/style-roles'
import UISelectItem from './UISelectItem.vue'
import { useSelectContext, type SelectOption } from './select.context'

defineProps<{ width?: 'fit' | 'trigger' | undefined }>()
const selectContentRecipe = defineRecipe({
  slots: { root: roleAttributes('selection-panel', 'root') },
  variants: { width: attributeVariants('root', ['data-width'], ['fit', 'trigger']) },
  defaults: { width: 'fit' },
})
defineSlots<{ 'option-leading'?(state: { option: SelectOption }): unknown }>()

const { options } = useSelectContext()
const ownerStyle = useOverlayOwnerStyle()
const surface = useTemplateRef<HTMLDivElement>('surface')
useOverlayLayoutMotion(() => surface.value?.parentElement, () => surface.value, { trackAnchor: true })
</script>

<template>
  <SelectContent v-bind="selectContentRecipe({ width }).root" :style="ownerStyle" data-opus-overlay-positioner>
    <div ref="surface" v-bind="roleAttributes('overlay-surface', 'root')" class="opus-overlay-part-frame">
      <SelectViewport v-bind="roleAttributes('selection-panel', 'viewport')">
        <UISelectItem v-for="option in options" :key="option.value" v-bind="option">
          <template v-if="$slots['option-leading']" #leading>
            <slot name="option-leading" :option="option" />
          </template>
        </UISelectItem>
      </SelectViewport>
    </div>
  </SelectContent>
</template>
