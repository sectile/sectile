<script setup lang="ts">
import { createPopoverHover, PopoverRoot, PopoverPortal, usePopoverTriggers } from '@sectile/vue/popover'
import { computed, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import type { NavigationMenuEntry } from './navigation-menu.contracts'
import { actionElement } from '../headless/action-source'
import { UIAnchor } from './anchor'
import { popoverDelays } from '../overlay/overlay-hover-delays'
import { PopoverPanel } from '../overlay/popover-panel'
import { usePanelFocus } from '../overlay/shared-overlay'
import { outerAttrs } from '../shared/control.attributes'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import { defineRecipe } from '../shared/recipe-variants'

const navigationPopoverRecipe = defineRecipe({
  slots: { root: { class: 'opus-navigation-popover' } },
  variants: { width: { wide: { root: { 'data-wide': 'true' } } } },
})

interface LinkGroup {
  id: string
  label?: string | undefined
  links: readonly NavigationMenuEntry[]
}

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  items: readonly NavigationMenuEntry[]
  label: string
  current?: string | undefined
  size?: ControlSize | undefined
  disabledItems?: readonly string[]
  disabled?: boolean
  unmountOnExit?: boolean
}>()
const emit = defineEmits<{ invoke: [id: string] }>()
const open = defineModel<boolean>('open', { default: false })
defineSlots<{
  label?(state: { entry: NavigationMenuEntry; open: boolean }): unknown
}>()

const rail = useTemplateRef<HTMLElement>('rail')
const panel = useTemplateRef<InstanceType<typeof PopoverPanel>>('panel')
const panelElement = () => actionElement(panel.value)
const panelID = useId()
const returnsFocus = shallowRef(true)
// The trigger group owns activation, hover intent and the branch buttons' ARIA; the model decides whether it is open.
const hoverTiming = createPopoverHover(popoverDelays)
const triggers = usePopoverTriggers<string>({
  open,
  hover: () => hoverTiming,
  onOpenChangeRequest(details) {
    // A pointer that leaves the menu returns focus only when it had moved into the panel.
    const element = panelElement()
    returnsFocus.value = details.open || element?.contains(element.ownerDocument.activeElement) === true
  },
})
const { active: target } = triggers
const anchor = computed(() => target.value?.element)
const { focusPanel } = usePanelFocus(open)
watch(panelElement, element => { triggers.content(element) }, { immediate: true, flush: 'post' })
watch([triggers.open, target], ([visible, current], [wasOpen, previous]) => {
  if (visible && triggers.method.value === 'keyboard' && (!wasOpen || current !== previous)) {
    focusPanel(panelElement, panel => panel.querySelector<HTMLElement>('a[href]'))
  }
}, { flush: 'post' })

const disabledItems = computed(() => new Set(props.disabledItems))
const disabled = (entry: NavigationMenuEntry) => props.disabled || entry.disabled || disabledItems.value.has(entry.id)
const branches = computed(() => props.items.filter(entry => entry.children?.length && !disabled(entry)))
const active = computed(() => branches.value.find(entry => entry.id === target.value?.value) ?? branches.value[0])
const displayed = computed(() => open.value && !!active.value)
const anchorTarget = computed(() => anchor.value ?? rail.value)

function collectGroups(entry: NavigationMenuEntry, label?: string): LinkGroup[] {
  const children = entry.children ?? []
  const links = children.filter(child => !child.children?.length)
  const groups: LinkGroup[] = links.length ? [{ id: entry.id, label, links }] : []
  for (const child of children) {
    if (child.children?.length && !disabled(child)) {
      groups.push(...collectGroups(child, label ? `${label} / ${child.label}` : child.label))
    }
  }
  return groups
}

const groups = computed(() => active.value ? collectGroups(active.value) : [])
const widePanel = computed(() =>
  groups.value.length > 1 ||
  groups.value.some(group => group.links.length > 1 && group.links.some(link => link.description)),
)

function follow(entry: NavigationMenuEntry) {
  if (disabled(entry)) return
  open.value = false
  emit('invoke', entry.id)
}

// A branch that becomes disabled or a leaf takes the panel with it.
watch(
  () => target.value === undefined || branches.value.some(entry => entry.id === target.value?.value),
  (available) => {
    if (!available) open.value = false
  },
)
const popoverHandlers = defineComponentHandlers(PopoverRoot, {
  'update:open'(value) {
    open.value = value
  },
})
</script>

<template>
  <PopoverRoot
    :unmount-on-exit="props.unmountOnExit"
    :open="displayed && !!anchorTarget"
    :anchor="anchorTarget"
    :label="active?.label ?? label"
    :auto-focus="false"
    :restore-focus="returnsFocus"
    :restore-focus-target="anchor ?? null"
    close-on-focus-leave
    :interact-outside-exclusions="rail ? [rail] : []"
    side="bottom"
    align="start"
    when-anchor-hidden="close"
    v-bind="popoverHandlers"
  >
    <nav ref="rail" class="opus-navigation-rail" v-bind="{ ...$attrs, ...outerAttrs($attrs), ...controlRecipe({ size }).root }" :aria-label="label">
      <ul class="opus-navigation-rail__items opus-scrollbar">
        <li v-for="entry in items" :key="entry.id">
          <button
            v-if="entry.children?.length"
            v-bind="triggers.trigger(entry.id)"
            class="opus-navigation-popover__row opus-opening-trigger"
            type="button"
            :disabled="disabled(entry)"
          >
            <slot name="label" :entry="entry" :open="displayed && active?.id === entry.id">
              <UIItemIcon v-if="entry.icon" :icon="entry.icon" />{{ entry.label }}
            </slot>
            <UIOpeningIcon />
          </button>
          <UIAnchor
            v-else
            class="opus-navigation-popover__row"
            :href="entry.href"
            :to="entry.to"
            :external="entry.external"
            :prefetch="entry.prefetch"
            :prefetch-on="entry.prefetchOn"
            :no-prefetch="entry.noPrefetch"
            :disabled="disabled(entry)"
            :current="current === entry.id ? 'page' : undefined"
            @click="follow(entry)"
          ><slot name="label" :entry="entry" :open="false"><UIItemIcon v-if="entry.icon" :icon="entry.icon" />{{ entry.label }}</slot></UIAnchor>
        </li>
      </ul>
    </nav>
    <PopoverPortal>
      <PopoverPanel
        ref="panel"
        v-bind="{ ...navigationPopoverRecipe({ width: widePanel ? 'wide' : undefined }).root, ...controlRecipe({ size }).root }"
        tabindex="-1"
      >
        <div :id="panelID" class="opus-navigation-popover__groups">
          <div v-for="group in groups" :key="group.id">
            <b v-if="group.label" class="opus-navigation-popover__group-label">{{ group.label }}</b>
            <ul class="opus-navigation-popover__links">
              <li v-for="entry in group.links" :key="entry.id">
                <UIAnchor
                  class="opus-navigation-popover__row"
                  :href="entry.href"
                  :to="entry.to"
                  :external="entry.external"
                  :prefetch="entry.prefetch"
                  :prefetch-on="entry.prefetchOn"
                  :no-prefetch="entry.noPrefetch"
                  :disabled="disabled(entry)"
                  :current="current === entry.id ? 'page' : undefined"
                  @click="follow(entry)"
                >
                  <UIItemIcon v-if="entry.icon" :icon="entry.icon" />
                  <span>{{ entry.label }}<small v-if="entry.description">{{ entry.description }}</small></span>
                </UIAnchor>
              </li>
            </ul>
          </div>
        </div>
      </PopoverPanel>
    </PopoverPortal>
  </PopoverRoot>
</template>
