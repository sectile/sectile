<script setup lang="ts">
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { SelectClose, SelectContent, SelectHandle, SelectOverlay, SelectViewport } from '@sectile/vue/select'
import { useTemplateRef } from 'vue'
import { useOverlayLayoutMotion } from '../overlay/overlay-layout.motion'
import { overlaySheetParts } from '../overlay/overlay-sheet-parts'
import { roleAttributes } from '../../styles/style-roles'
import UISelectItem from './UISelectItem.vue'
import { useSelectContext, type SelectOption } from './select.context'

const { sheet = false } = defineProps<{ width?: 'fit' | 'trigger' | undefined; sheet?: boolean }>()
const { overlay: Backdrop, bar: SheetBar } = overlaySheetParts(SelectOverlay, SelectHandle, SelectClose)
const selectContentRecipe = defineRecipe({
  slots: { root: roleAttributes('selection-panel', 'root') },
  variants: { width: attributeVariants('root', ['data-width'], ['fit', 'trigger']) },
  defaults: { width: 'fit' },
})
defineSlots<{ 'option-leading'?(state: { option: SelectOption }): unknown }>()

const { options } = useSelectContext()
const surface = useTemplateRef<HTMLDivElement>('surface')
useOverlayLayoutMotion(() => surface.value?.parentElement, () => surface.value, { trackAnchor: () => !sheet, enabled: () => !sheet })
</script>

<template>
  <Backdrop v-if="sheet" />
  <SelectContent v-bind="selectContentRecipe({ width }).root" data-opus-overlay-positioner>
    <SheetBar v-if="sheet" />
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
