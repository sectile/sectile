<script setup lang="ts">
import { BranchIcon, CheckedIcon, IndeterminateIcon } from '../shared/icons'
import type { MenuItemProps, MenuItemSlotProps } from '@sectile/vue/menu'
import { useTemplateRef, type Component, type ComponentPublicInstance } from 'vue'
import type { LinkDestination, LinkPrefetchProps } from '../shared/link-component'
import { MenuItemLink } from './menu-item-link'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import UISpinner from '../progress/UISpinner.vue'
import { actionElement, useCollectionActionItem } from '../collection/collection-actions'

const menuItemRecipe = defineRecipe({
  slots: { root: {} },
  variants: { tone: attributeVariants('root', ['data-opus-menu-tone'], ['danger']) },
})

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<MenuItemProps & LinkPrefetchProps & {
  icon?: Component | undefined
  tone?: 'danger' | undefined
  href?: string | undefined
  to?: LinkDestination | undefined
  external?: boolean
  replace?: boolean
}>(), { checked: undefined, prefetch: undefined, noPrefetch: undefined })
const element = useTemplateRef<ComponentPublicInstance>('element')
const action = useCollectionActionItem(
  () => props.value,
  () => actionElement(element.value),
  () => props.to != null || props.href != null,
  () => !props.asChild,
)
defineSlots<{
  default?(state: MenuItemSlotProps): unknown
  leading?(state: MenuItemSlotProps): unknown
  trailing?(state: MenuItemSlotProps): unknown
}>()
</script>

<template>
  <MenuItemLink
    ref="element"
    v-bind="{ ...$attrs, ...menuItemRecipe({ tone }).root, 'aria-busy': action?.pending.value || undefined }"
    :value="value"
    :disabled="disabled || action?.canInvoke.value === false"
    :checked="checked"
    :radio="radio"
    :as="as"
    :as-child="asChild"
    :href="href"
    :to="to"
    :external="external"
    :replace="replace"
    :prefetch="prefetch"
    :prefetch-on="prefetchOn"
    :no-prefetch="noPrefetch"
    v-slot="state"
  >
    <span v-if="!asChild && state.checked !== undefined" class="opus-menu-item__check" aria-hidden="true">
      <template v-if="state.checked">
        <span v-if="radio" class="opus-menu-item__dot" />
        <IndeterminateIcon v-else-if="state.checked === 'indeterminate'" />
        <CheckedIcon v-else />
      </template>
    </span>
    <span v-if="!asChild && (icon || $slots['leading'])" class="opus-menu-item__leading" aria-hidden="true">
      <slot name="leading" v-bind="state"><component :is="icon" v-if="icon" /></slot>
    </span>
    <slot v-bind="state" />
    <template v-if="!asChild">
      <slot name="trailing" v-bind="state">
        <UISpinner v-if="action?.pending.value" aria-hidden="true" />
        <!-- Like the menu bar of a desktop, a menubar marks no item of its own: each of them opens a menu below it. -->
        <span v-else-if="state.submenu === 'beside'" class="opus-inset-icon opus-menu-item__chevron" aria-hidden="true">
          <BranchIcon />
        </span>
      </slot>
    </template>
  </MenuItemLink>
</template>
