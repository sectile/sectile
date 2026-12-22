<script lang="ts">
import { PopoverContent } from '@sectile/vue/popover'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'

const NavigationPopoverContent = withAnimatedOverlayPart(PopoverContent)
</script>

<script setup lang="ts">
import { createPopoverHover, PopoverRoot, PopoverPortal, usePopoverTriggers } from '@sectile/vue/popover'
import { computed, nextTick, useId, useTemplateRef, watch } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import type { NavigationMenuEntry } from './navigation-menu.contracts'
import { actionElement } from '../headless/action-source'
import { UIAnchor } from './anchor'
import { usePanelFocus } from '../overlay/shared-overlay'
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

const props = defineProps<{
  items: readonly NavigationMenuEntry[]
  label: string
  current?: string | undefined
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
const panel = useTemplateRef<InstanceType<typeof NavigationPopoverContent>>('panel')
const panelElement = () => actionElement(panel.value)
const panelID = useId()
// The trigger group owns activation, hover intent and the branch buttons' ARIA; the model mirrors it.
const hoverTiming = createPopoverHover({ openDelay: 140, closeDelay: 180 })
const triggers = usePopoverTriggers<string>({ hover: () => hoverTiming })
const { active: target } = triggers
const anchor = computed(() => target.value?.element)
const { focusPanel } = usePanelFocus(open)
watch(triggers.open, value => { open.value = value }, { flush: 'sync' })
watch(open, value => { if (!value) triggers.close() }, { flush: 'sync' })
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

function scrollRail(event: Event) {
  if (!displayed.value || !anchor.value) return
  const railBounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const triggerBounds = anchor.value.getBoundingClientRect()
  if (triggerBounds.right <= railBounds.left || triggerBounds.left >= railBounds.right) {
    open.value = false
  }
}

function follow(entry: NavigationMenuEntry) {
  if (disabled(entry)) return
  open.value = false
  emit('invoke', entry.id)
}

function dismiss(reason: string) {
  if (reason === 'escape') {
    const trigger = anchor.value
    void nextTick(() => {
      if (!displayed.value) trigger?.focus({ preventScroll: true })
    })
  }
}

function leaveFocus(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !panelElement()?.contains(event.relatedTarget)) {
    open.value = false
  }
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
  openChangeRequest(details) {
    if (details.reason !== undefined) dismiss(details.reason)
  },
})
</script>

<template>
  <PopoverRoot
    :unmount-on-exit="props.unmountOnExit"
    :open="displayed && !!anchorTarget"
    :anchor="anchorTarget"
    :label="active?.label ?? label"
    :described-by="null"
    :auto-focus="false"
    :restore-focus="false"
    close-on-focus-leave
    :interact-outside-exclusions="rail ? [rail] : []"
    side="bottom"
    align="start"
    strategy="fixed"
    tracking="animation-frame"
    close-on-interact-outside
    v-bind="popoverHandlers"
  >
    <nav ref="rail" class="opus-navigation-rail" :aria-label="label">
      <ul class="opus-navigation-rail__items opus-scrollbar" @scroll="scrollRail">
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
          ><UIItemIcon v-if="entry.icon" :icon="entry.icon" />{{ entry.label }}</UIAnchor>
        </li>
      </ul>
    </nav>
    <PopoverPortal>
      <NavigationPopoverContent
        ref="panel"
        v-bind="navigationPopoverRecipe({ width: widePanel ? 'wide' : undefined }).root"
        tabindex="-1"
        @focusout="leaveFocus"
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
      </NavigationPopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
