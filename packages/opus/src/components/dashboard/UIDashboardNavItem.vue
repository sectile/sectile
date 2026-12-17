<script setup lang="ts">
import { DisclosureTrigger } from '@sectile/vue/disclosure'
import { Primitive } from '@sectile/vue/primitive'
import { TooltipArrow, TooltipContent, TooltipPortal, TooltipTrigger } from '@sectile/vue/tooltip'
import { computed, ref, useId, useTemplateRef, watch, type AriaAttributes, type Component, type VNodeChild } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import UIButton from '../button/UIButton.vue'
import UIIconButton from '../button/UIIconButton.vue'
import { UITooltip } from '../overlay/tooltip'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import UIDisclosure from '../disclosure/UIDisclosure.vue'
import UIDisclosureContent from '../disclosure/UIDisclosureContent.vue'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
import { BranchIcon } from '../shared/icons'
import type { LinkDestination } from '../shared/link-component'
import { useMessages } from '../shared/opus.messages'
import { useDashboardSidebar } from './dashboard-sidebar.context'
import { dashboardMessages } from './dashboard.messages'

const TooltipSurface = withAnimatedOverlayPart(TooltipContent, { frame: true })
const { label, description, shortLabel, icon, href, to, current, active, disclosureLabel } = defineProps<{
  label?: string
  description?: string
  shortLabel?: string
  icon?: Component
  href?: string
  to?: LinkDestination
  current?: AriaAttributes['aria-current']
  active?: boolean
  disclosureLabel?: string
}>()
const expanded = defineModel<boolean>('expanded', { default: false })
const slots = defineSlots<{ default?(): VNodeChild; media?(): VNodeChild; children?(): VNodeChild }>()
const sidebar = useDashboardSidebar()
const messages = useMessages('dashboard', dashboardMessages)
const collapsed = computed(() => sidebar?.collapsed.value ?? false)
const isLink = computed(() => (to ?? href) != null)
const isCurrent = computed(() => active || (!!current && current !== 'false'))
const tooltipOpen = ref(false)
const tooltip = useTemplateRef<InstanceType<typeof UITooltip>>('tooltip')
const entry = useTemplateRef<HTMLDivElement>('entry')
let pointerActivation = false
const contentId = useId()
const descriptionId = useId()

watch(collapsed, (compact) => {
  if (!compact) closeTooltip()
})

const compactText = computed(() => {
  if (shortLabel?.trim()) return shortLabel.trim()
  const text = label?.replace(/\s/gu, '') ?? ''
  const characters = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)
    : Array.from(text)
  return characters.slice(0, 2).join('')
})

function toggleChildren() {
  if (collapsed.value) {
    expanded.value = true
    sidebar?.setCollapsed(false)
  } else {
    expanded.value = !expanded.value
  }
}

const toggleHandlers = defineComponentHandlers(UIButton, { click: toggleChildren })
const actionHandlers = defineComponentHandlers(UIButton, {
  click() {
    closeTooltip()
    if (!isLink.value && slots.children) toggleChildren()
  },
})

function closeTooltip() {
  tooltipOpen.value = false
  tooltip.value?.requestClose()
}

function onPointerDown() {
  // Focus from a pointer press must not reopen the tooltip before the click arrives.
  pointerActivation = true
  closeTooltip()
}

function allowTooltip() {
  pointerActivation = false
}

function onPointerLeave(event: PointerEvent) {
  allowTooltip()
  if (event.currentTarget instanceof HTMLElement && event.currentTarget.matches(':focus:not(:focus-visible)')) {
    closeTooltip()
  }
}

const tooltipHandlers = defineComponentHandlers(UITooltip, {
  'update:open'(open) {
    tooltipOpen.value = collapsed.value && !pointerActivation && open
  },
})
</script>

<template>
  <component v-if="label"
    :is="$slots['children'] ? UIDisclosure : 'li'"
    v-bind="$slots['children'] ? { as: 'li', modelValue: !collapsed && expanded, contentId } : {}"
    class="opus-dashboard-nav-item"
    :data-collapsed="collapsed || undefined"
    :data-active="isCurrent || undefined"
  >
    <div ref="entry" v-bind="interactionStyleAttributes({ selected: isCurrent })"
      class="opus-dashboard-nav-item__entry" data-opus-button-context="navigation-row">
      <UITooltip ref="tooltip" :open="collapsed && tooltipOpen" :group="sidebar?.tooltipGroup" :suspended="!collapsed"
        side="right" v-bind="tooltipHandlers">
        <TooltipTrigger as-child>
          <!-- A row without a destination is the disclosure trigger of its children. -->
          <component :is="!isLink && $slots['children'] ? DisclosureTrigger : Primitive" as-child>
          <UIButton class="opus-dashboard-nav-item__action" variant="ghost" layout="navigation"
            :href="href" :to="to" :label="label" :aria-current="current || undefined"
            :data-opus-button-active="isCurrent ? '' : undefined"
            :aria-describedby="!collapsed && description ? descriptionId : undefined"
            :data-dashboard-destination="isLink || !$slots['children'] ? '' : undefined"
            @pointerdown="onPointerDown"
            @pointerleave="onPointerLeave"
            @blur="allowTooltip"
            v-bind="actionHandlers"
          >
            <span class="opus-dashboard-nav-item__media" aria-hidden="true">
              <slot name="media">
                <component :is="icon" v-if="icon" />
                <span v-else class="opus-dashboard-nav-item__initials">{{ compactText }}</span>
              </slot>
            </span>
            <span class="opus-dashboard-nav-item__label" :data-described="Boolean(description) || undefined">
              <UIOverflowText class="opus-dashboard-nav-item__name" :text="label" :trigger="entry" :disabled="collapsed" />
              <UIOverflowText v-if="description" :id="descriptionId" class="opus-dashboard-nav-item__description"
                :text="description" :trigger="entry" :disabled="collapsed" />
            </span>
            <BranchIcon v-if="!isLink && $slots['children']" class="opus-dashboard-nav-item__chevron" aria-hidden="true" />
          </UIButton>
          </component>
        </TooltipTrigger>
        <!-- Keep the compact tooltip mounted so its interaction can apply the hover delay. -->
        <TooltipPortal v-if="collapsed">
          <TooltipSurface>
            <TooltipArrow />
            {{ label }}
          </TooltipSurface>
        </TooltipPortal>
      </UITooltip>
      <DisclosureTrigger v-if="isLink && $slots['children']" as-child>
        <UIIconButton class="opus-dashboard-nav-item__expander" variant="ghost" size="sm" layout="neutral-icon"
          :data-opus-button-active="isCurrent ? '' : undefined"
          :icon="BranchIcon" :label="disclosureLabel ?? messages.submenu(label ?? '')" v-bind="toggleHandlers" />
      </DisclosureTrigger>
    </div>
    <UIDisclosureContent v-if="$slots['children']" class="opus-dashboard-nav-item__child-content">
      <ul class="opus-dashboard-nav-item__children" role="list"><slot name="children" /></ul>
    </UIDisclosureContent>
  </component>
  <UIDisclosure
    v-else-if="disclosureLabel && $slots['children']"
    as="li"
    class="opus-dashboard-nav-item"
    :data-collapsed="collapsed || undefined"
    :model-value="!collapsed && expanded"
    @update:model-value="expanded = $event"
  >
    <div class="opus-dashboard-nav-item__row" data-opus-button-context="navigation-row">
      <DisclosureTrigger as-child>
        <UIButton
          class="opus-dashboard-nav-item__toggle"
          variant="ghost"
          size="sm"
          :label="disclosureLabel"
        >
          <template #leading><BranchIcon /></template>
        </UIButton>
      </DisclosureTrigger>
      <slot />
    </div>
    <UIDisclosureContent class="opus-dashboard-nav-item__child-content">
      <ul class="opus-dashboard-nav-item__children" role="list">
        <slot name="children" />
      </ul>
    </UIDisclosureContent>
  </UIDisclosure>
  <li v-else class="opus-dashboard-nav-item" :data-collapsed="collapsed || undefined">
    <slot />
    <ul v-if="$slots['children']" class="opus-dashboard-nav-item__children" role="list"><slot name="children" /></ul>
  </li>
</template>

<style scoped>
.opus-dashboard-nav-item {
  min-inline-size: 0;
}

.opus-dashboard-nav-item__entry {
  --opus-dashboard-nav-media-size: calc(var(--opus-control-height-sm) * 2 / 3);

  display: flex;
  align-items: center;
  gap: var(--opus-space-2xs);
}

.opus-dashboard-nav-item__entry,
.opus-dashboard-nav-item__row {
  border-radius: var(--opus-control-radius);
  background-color: transparent;
  transition: var(--opus-transition-feedback);
}

@media (hover: hover) {
  :is(.opus-dashboard-nav-item__entry, .opus-dashboard-nav-item__row):hover:not(:--opus-feedback-suppressed) {
    background-color: var(--opus-dashboard-nav-hover-background, var(--opus-color-surface-hover));
  }
}

/* A press on a control lies inside its row, so the row is active too; no `:has()` is needed to reach it. */
.opus-dashboard-nav-item__entry:active:not(:--opus-feedback-suppressed),
.opus-dashboard-nav-item__row:active:not(:--opus-feedback-suppressed) {
  background-color: var(--opus-dashboard-nav-press-background, var(--opus-color-surface-active));
}

.opus-dashboard-nav-item[data-active] > .opus-dashboard-nav-item__entry,
.opus-dashboard-nav-item__row:has(> [aria-current]:not([aria-current="false"])) {
  --opus-dashboard-nav-chevron-color: var(--opus-color-accent);

  background-color: var(--opus-color-accent-soft);
}

.opus-dashboard-nav-item__entry .opus-dashboard-nav-item__action {
  flex: 1 1 auto;
  min-inline-size: 0;
  overflow: clip;
}

.opus-dashboard-nav-item__media {
  display: grid;
  flex: none;
  place-items: center;
  inline-size: var(--opus-dashboard-nav-media-size);
  aspect-ratio: 1;
  color: var(--opus-color-text-muted);
  transition: var(--opus-transition-feedback);
}

.opus-dashboard-nav-item__action:is([data-opus-button-active], :focus-visible, :active) .opus-dashboard-nav-item__media {
  color: inherit;
}

@media (hover: hover) {
  .opus-dashboard-nav-item__action:hover .opus-dashboard-nav-item__media { color: inherit; }
}

.opus-dashboard-nav-item__media :deep(:is(img, video)) {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  border-radius: var(--opus-radius-sm);
  object-fit: cover;
}

.opus-dashboard-nav-item__media :deep(svg) {
  max-inline-size: 100%;
  max-block-size: 100%;
}

.opus-dashboard-nav-item__initials {
  font-size: var(--opus-font-size-metadata);
  font-weight: 650;
  white-space: nowrap;
}

.opus-dashboard-nav-item__label {
  display: grid;
  flex: 1 1 auto;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.opus-dashboard-nav-item__label[data-described] {
  row-gap: var(--opus-space-2xs);
  line-height: 1.2;
}

.opus-dashboard-nav-item__label:not([data-described]) > .opus-dashboard-nav-item__name {
  white-space: normal;
}

.opus-dashboard-nav-item__description {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  font-weight: 400;
  visibility: var(--opus-dashboard-nav-detail, hidden);
}

.opus-dashboard-nav-item__action:focus-visible,
.opus-dashboard-nav-item[data-active] > .opus-dashboard-nav-item__entry {
  --opus-dashboard-nav-detail: visible;
}

@media (hover: hover) {
  .opus-dashboard-nav-item:not([data-active]) > .opus-dashboard-nav-item__entry .opus-dashboard-nav-item__action:hover {
    --opus-dashboard-nav-detail: visible;
  }
}

.opus-dashboard-nav-item__entry .opus-dashboard-nav-item__expander { flex: none; }

.opus-dashboard-nav-item__chevron,
.opus-dashboard-nav-item__expander :deep(svg) {
  flex: none;
  inline-size: var(--opus-control-size-icon);
  block-size: var(--opus-control-size-icon);
}

.opus-dashboard-nav-item__chevron,
.opus-dashboard-nav-item__expander :deep(svg),
.opus-dashboard-nav-item__toggle :deep(svg) {
  transition: rotate var(--opus-motion-fast) var(--opus-ease-out);
}

.opus-dashboard-nav-item__action[aria-expanded="true"] .opus-dashboard-nav-item__chevron,
.opus-dashboard-nav-item__expander[aria-expanded="true"] :deep(svg),
.opus-dashboard-nav-item__toggle[aria-expanded="true"] :deep(svg) {
  rotate: 90deg;
}

@container opus-dashboard (inline-size > 42rem) {
  .opus-dashboard-nav-item > .opus-dashboard-nav-item__entry > .opus-dashboard-nav-item__action {
    padding-inline-start: var(--opus-space-lg);
    transition: padding-inline-start var(--opus-motion-standard) var(--opus-ease-out);
  }

  .opus-dashboard-nav-item__label {
    overflow: clip;
  }

  .opus-dashboard-nav-item__label:not([data-described]) > .opus-dashboard-nav-item__name {
    white-space: nowrap;
  }

  .opus-dashboard-nav-item[data-collapsed] > .opus-dashboard-nav-item__entry .opus-dashboard-nav-item__action,
  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-nav-item > .opus-dashboard-nav-item__entry .opus-dashboard-nav-item__action {
    padding-inline-start: max(0px, calc((var(--opus-dashboard-sidebar-rail-width) - 2 * var(--opus-space-md)
      - var(--opus-frame-border-width) - var(--opus-dashboard-nav-media-size)) / 2));
    padding-inline-end: 0;
  }

  .opus-dashboard-nav-item[data-collapsed] > .opus-dashboard-nav-item__entry .opus-dashboard-nav-item__label,
  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-nav-item > .opus-dashboard-nav-item__entry .opus-dashboard-nav-item__label {
    visibility: hidden;
  }

  .opus-dashboard-nav-item[data-collapsed] > .opus-dashboard-nav-item__entry :is(.opus-dashboard-nav-item__chevron, .opus-dashboard-nav-item__expander),
  .opus-dashboard-nav-item[data-collapsed] > .opus-dashboard-nav-item__children,
  .opus-dashboard-nav-item[data-collapsed] > .opus-dashboard-nav-item__row > .opus-dashboard-nav-item__toggle,
  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-nav-item > .opus-dashboard-nav-item__entry :is(.opus-dashboard-nav-item__chevron, .opus-dashboard-nav-item__expander),
  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-nav-item > .opus-dashboard-nav-item__children,
  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-nav-item > .opus-dashboard-nav-item__row > .opus-dashboard-nav-item__toggle {
    display: none;
  }
}

.opus-dashboard-nav-item__row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  padding-inline-start: var(--opus-space-xs);
}

.opus-dashboard-nav-item__toggle {
  color: var(--opus-dashboard-nav-chevron-color, var(--opus-color-text));
}

:slotted(:is(a, button)) {
  display: flex;
  box-sizing: border-box;
  align-items: center;
  gap: 0.625rem;
  min-block-size: var(--opus-dashboard-nav-item-height, var(--opus-control-height-md));
  inline-size: 100%;
  padding: var(--opus-dashboard-nav-item-padding-block, var(--opus-space-sm)) var(--opus-control-padding-inline);
  border: 0;
  border-radius: var(--opus-control-radius);
  background: transparent;
  color: var(--opus-color-text);
  font: inherit;
  font-size: var(--opus-dashboard-nav-item-font-size, var(--opus-font-size-body));
  text-align: start;
  text-decoration: none;
  overflow-wrap: anywhere;
  cursor: pointer;
}

@media (hover: hover) {
  :slotted(:is(a, button):where(:hover:not(:--opus-feedback-suppressed))) {
    background: var(--opus-dashboard-nav-hover-background, var(--opus-color-surface-hover));
  }
}

:slotted(:is(a, button):where(:active:not(:--opus-feedback-suppressed))) {
  background: var(--opus-dashboard-nav-press-background, var(--opus-color-surface-active));
}

:slotted(:is(a, button):where([aria-current]:not([aria-current="false"]))) {
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent);
  font-weight: 650;
}

.opus-dashboard-nav-item__row :slotted(:is(a, button)) {
  padding-inline-start: var(--opus-space-xs);
  background: transparent;
}

:slotted(:is(a, button):is(:disabled, [aria-disabled="true"])) {
  opacity: 0.5;
  cursor: var(--opus-input-state-cursor, not-allowed);
}

:slotted(:is(a, button):focus-visible) {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

.opus-dashboard-nav-item__children {
  --opus-dashboard-nav-item-height: var(--opus-control-height-sm);
  --opus-dashboard-nav-item-padding-block: var(--opus-space-xs);
  --opus-dashboard-nav-item-font-size: var(--opus-font-size-body-sm);

  display: grid;
  gap: var(--opus-space-2xs);
  margin-block: var(--opus-space-2xs) 0.375rem;
  margin-inline: var(--opus-control-padding-inline) 0;
  padding: 0;
  padding-inline-start: var(--opus-space-xs);
  border-inline-start: 1px solid var(--opus-color-divider);
  list-style: none;
}
</style>
