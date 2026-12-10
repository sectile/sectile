<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import type { MenuItemProps, MenuItemSlotProps } from '@sectile/vue/menu'
import { useTemplateRef, type Component, type ComponentPublicInstance } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { LinkPrefetchProps } from '../shared/link-component'
import { MenuItemLink } from './menu-item-link'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import UISpinner from '../progress/UISpinner.vue'
import { actionElement, useCollectionActionItem } from '../collection/collection-actions'

const menuItemRecipe = defineRecipe({
  slots: { root: {} },
  variants: { tone: attributeVariants('root', ['data-ui-menu-tone'], ['danger']) },
})

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<MenuItemProps & LinkPrefetchProps & {
  icon?: Component | undefined
  tone?: 'danger' | undefined
  href?: string | undefined
  to?: RouteLocationRaw | undefined
  external?: boolean
  replace?: boolean
}>(), { prefetch: undefined, noPrefetch: undefined })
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
    <span v-if="!asChild && (icon || $slots['leading'])" class="ui-menu-item__leading" aria-hidden="true">
      <slot name="leading" v-bind="state"><component :is="icon" v-if="icon" /></slot>
    </span>
    <slot v-bind="state" />
    <template v-if="!asChild">
      <slot name="trailing" v-bind="state">
        <UISpinner v-if="action?.pending.value" aria-hidden="true" />
        <span v-else-if="state.branch" class="ui-inset-icon ui-menu-item__chevron" aria-hidden="true">
          <ChevronRight />
        </span>
      </slot>
    </template>
  </MenuItemLink>
</template>
