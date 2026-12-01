<script setup lang="ts">
import { ChevronRight } from "@lucide/vue";
import { DisclosureTrigger } from "@sectile/vue/disclosure";
import { TooltipArrow, TooltipContent, TooltipPortal, TooltipTrigger } from "@sectile/vue/tooltip";
import { computed, ref, useId, useTemplateRef, watch, type AriaAttributes, type Component, type VNodeChild } from "vue";
import type { RouteLocationRaw } from "vue-router";
import { defineComponentHandlers } from "../../component-handlers";
import { interactionStyleAttributes } from "../../style/interaction-state";
import UIButton from "../button/UIButton.vue";
import { UITooltip } from "../catalog/tooltip";
import { withAnimatedOverlayPart } from "../catalog/overlay-motion-part";
import UIDisclosure from "../disclosure/UIDisclosure.vue";
import UIDisclosureContent from "../disclosure/UIDisclosureContent.vue";
import UIOverflowText from "../UIOverflowText.vue";
import { useDashboardSidebar } from "./dashboard-sidebar-context";

const TooltipSurface = withAnimatedOverlayPart(TooltipContent, { frame: true });
const { label, description, shortLabel, icon, href, to, current, active, disclosureLabel } = defineProps<{
  label?: string;
  description?: string;
  shortLabel?: string;
  icon?: Component;
  href?: string;
  to?: RouteLocationRaw;
  current?: AriaAttributes["aria-current"];
  active?: boolean;
  disclosureLabel?: string;
}>();
const expanded = defineModel<boolean>("expanded", { default: false });
const slots = defineSlots<{ default?(): VNodeChild; media?(): VNodeChild; children?(): VNodeChild }>();
const sidebar = useDashboardSidebar();
const collapsed = computed(() => sidebar?.collapsed.value ?? false);
const isLink = computed(() => (to ?? href) != null);
const isCurrent = computed(() => active || (!!current && current !== "false"));
const tooltipOpen = ref(false);
const tooltip = useTemplateRef<InstanceType<typeof UITooltip>>("tooltip");
const entry = useTemplateRef<HTMLDivElement>("entry");
let pointerActivation = false;
const contentId = useId();
const descriptionId = useId();

watch(collapsed, (compact) => {
  if (!compact) closeTooltip();
});

const compactText = computed(() => {
  if (shortLabel?.trim()) return shortLabel.trim();
  const text = label?.replace(/\s/gu, "") ?? "";
  const characters = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)
    : Array.from(text);
  return characters.slice(0, 2).join("");
});

function toggleChildren() {
  if (collapsed.value) {
    expanded.value = true;
    sidebar?.setCollapsed(false);
  } else {
    expanded.value = !expanded.value;
  }
}

const toggleHandlers = defineComponentHandlers(UIButton, { onClick: toggleChildren });
const actionHandlers = defineComponentHandlers(UIButton, {
  onClick() {
    closeTooltip();
    if (!isLink.value && slots.children) toggleChildren();
  },
});

function closeTooltip() {
  tooltipOpen.value = false;
  tooltip.value?.requestClose();
}

function onPointerDown() {
  // Focus from a pointer press must not reopen the tooltip before the click arrives.
  pointerActivation = true;
  closeTooltip();
}

function allowTooltip() {
  pointerActivation = false;
}

function onPointerLeave(event: PointerEvent) {
  allowTooltip();
  if (event.currentTarget instanceof HTMLElement && event.currentTarget.matches(":focus:not(:focus-visible)")) {
    closeTooltip();
  }
}

const tooltipHandlers = defineComponentHandlers(UITooltip, {
  "onUpdate:open"(open) {
    tooltipOpen.value = collapsed.value && !pointerActivation && open;
  },
});
</script>

<template>
  <component v-if="label"
    :is="$slots.children ? UIDisclosure : 'li'"
    v-bind="$slots.children ? { as: 'li', modelValue: !collapsed && expanded, contentId } : {}"
    class="ui-dashboard-nav-item"
    :data-collapsed="collapsed || undefined"
    :data-active="isCurrent || undefined"
  >
    <div ref="entry" v-bind="interactionStyleAttributes({ selected: isCurrent })"
      class="ui-dashboard-nav-item__entry" data-ui-button-context="navigation-row">
      <UITooltip ref="tooltip" :open="collapsed && tooltipOpen" :group="sidebar?.tooltipGroup" :suspended="!collapsed"
        side="right" v-bind="tooltipHandlers">
        <TooltipTrigger as-child>
          <UIButton class="ui-dashboard-nav-item__action" variant="ghost" layout="navigation"
            :href="href" :to="to" :label="label" :aria-current="current || undefined"
            :data-ui-button-active="isCurrent ? '' : undefined"
            :aria-describedby="!collapsed && description ? descriptionId : undefined"
            :aria-expanded="!isLink && $slots.children ? !collapsed && expanded : undefined"
            :aria-controls="!isLink && $slots.children ? contentId : undefined"
            :data-dashboard-destination="isLink || !$slots.children ? '' : undefined"
            @pointerdown="onPointerDown"
            @pointerleave="onPointerLeave"
            @blur="allowTooltip"
            v-bind="actionHandlers"
          >
            <span class="ui-dashboard-nav-item__media" aria-hidden="true">
              <slot name="media">
                <component :is="icon" v-if="icon" />
                <span v-else class="ui-dashboard-nav-item__initials">{{ compactText }}</span>
              </slot>
            </span>
            <span class="ui-dashboard-nav-item__label" :data-described="Boolean(description) || undefined">
              <UIOverflowText class="ui-dashboard-nav-item__name" :text="label" :trigger="entry" :disabled="collapsed" />
              <UIOverflowText v-if="description" :id="descriptionId" class="ui-dashboard-nav-item__description"
                :text="description" :trigger="entry" :disabled="collapsed" />
            </span>
            <ChevronRight v-if="!isLink && $slots.children" class="ui-dashboard-nav-item__chevron" aria-hidden="true" />
          </UIButton>
        </TooltipTrigger>
        <!-- Keep the compact tooltip mounted so its interaction can apply the hover delay. -->
        <TooltipPortal v-if="collapsed">
          <TooltipSurface>
            <TooltipArrow />
            {{ label }}
          </TooltipSurface>
        </TooltipPortal>
      </UITooltip>
      <UIButton v-if="isLink && $slots.children" class="ui-dashboard-nav-item__expander" variant="ghost" size="sm" layout="neutral-icon"
        :data-ui-button-active="isCurrent ? '' : undefined"
        :icon="ChevronRight" :label="disclosureLabel ?? `${label} 하위 메뉴`" :aria-expanded="!collapsed && expanded"
        :aria-controls="contentId" v-bind="toggleHandlers" />
    </div>
    <UIDisclosureContent v-if="$slots.children" class="ui-dashboard-nav-item__child-content">
      <ul class="ui-dashboard-nav-item__children" role="list"><slot name="children" /></ul>
    </UIDisclosureContent>
  </component>
  <UIDisclosure
    v-else-if="disclosureLabel && $slots.children"
    as="li"
    class="ui-dashboard-nav-item"
    :data-collapsed="collapsed || undefined"
    :model-value="!collapsed && expanded"
    @update:model-value="expanded = $event"
  >
    <div class="ui-dashboard-nav-item__row" data-ui-button-context="navigation-row">
      <DisclosureTrigger as-child>
        <UIButton
          class="ui-dashboard-nav-item__toggle"
          variant="ghost"
          size="sm"
          :label="disclosureLabel"
        >
          <template #leading><ChevronRight /></template>
        </UIButton>
      </DisclosureTrigger>
      <slot />
    </div>
    <UIDisclosureContent class="ui-dashboard-nav-item__child-content">
      <ul class="ui-dashboard-nav-item__children" role="list">
        <slot name="children" />
      </ul>
    </UIDisclosureContent>
  </UIDisclosure>
  <li v-else class="ui-dashboard-nav-item" :data-collapsed="collapsed || undefined">
    <slot />
    <ul v-if="$slots.children" class="ui-dashboard-nav-item__children" role="list"><slot name="children" /></ul>
  </li>
</template>

<style scoped>
.ui-dashboard-nav-item {
  min-inline-size: 0;
}

.ui-dashboard-nav-item__entry {
  --ui-dashboard-nav-media-size: calc(var(--ui-control-height-small) * 2 / 3);

  display: flex;
  align-items: center;
  gap: var(--ui-space-2xs);
}

.ui-dashboard-nav-item__entry,
.ui-dashboard-nav-item__row {
  border-radius: var(--ui-control-radius);
  background-color: transparent;
  transition: background-color var(--ui-motion-fast) var(--ui-ease-out);
}

@media (hover: hover) {
  :is(.ui-dashboard-nav-item__entry, .ui-dashboard-nav-item__row):hover:not(:--ui-feedback-suppressed) {
    background-color: var(--ui-color-surface-hover);
  }
}

.ui-dashboard-nav-item__entry:not(:--ui-feedback-suppressed):has(> :is(.ui-dashboard-nav-item__action, .ui-dashboard-nav-item__expander):active),
.ui-dashboard-nav-item__row:has(> .ui-dashboard-nav-item__toggle:active) {
  background-color: var(--ui-color-surface-active);
}

.ui-dashboard-nav-item[data-active] > .ui-dashboard-nav-item__entry,
.ui-dashboard-nav-item__row:has(> [aria-current]:not([aria-current="false"])) {
  --ui-dashboard-nav-chevron-color: var(--ui-color-accent);

  background-color: var(--ui-color-accent-soft);
}

.ui-dashboard-nav-item__entry .ui-dashboard-nav-item__action {
  flex: 1 1 auto;
  min-inline-size: 0;
  overflow: clip;
}

.ui-dashboard-nav-item__media {
  display: grid;
  flex: none;
  place-items: center;
  inline-size: var(--ui-dashboard-nav-media-size);
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--ui-radius-sm);
}

.ui-dashboard-nav-item__media :deep(:is(img, video)) {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}

.ui-dashboard-nav-item__media :deep(svg) {
  max-inline-size: 100%;
  max-block-size: 100%;
}

.ui-dashboard-nav-item__initials {
  font-size: var(--ui-font-size-metadata);
  font-weight: 650;
  white-space: nowrap;
}

.ui-dashboard-nav-item__label {
  display: grid;
  flex: 1 1 auto;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.ui-dashboard-nav-item__label[data-described] {
  align-items: center;
  min-block-size: calc(2 * var(--ui-font-size-body) + var(--ui-space-2xs));
  line-height: 1.2;
}

.ui-dashboard-nav-item__label[data-described] > * {
  grid-area: 1 / 1;
}

.ui-dashboard-nav-item__label:not([data-described]) > .ui-dashboard-nav-item__name {
  white-space: normal;
}

.ui-dashboard-nav-item__label[data-described] .ui-dashboard-nav-item__name {
  font-size: calc(var(--ui-font-size-body) * 1.1);
  transform-origin: left center;
  transform: translateY(calc(-0.875 * var(--ui-space-sm) * var(--ui-dashboard-nav-detail, 0)))
    scale(calc(1 - 0.12 * var(--ui-dashboard-nav-detail, 0)));
  transition: transform var(--ui-motion-fast) var(--ui-ease-out);
}

.ui-dashboard-nav-item__label[data-described] .ui-dashboard-nav-item__name:dir(rtl) {
  transform-origin: right center;
}

.ui-dashboard-nav-item__description {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
  font-weight: 400;
  opacity: var(--ui-dashboard-nav-detail, 0);
  translate: 0 calc(var(--ui-space-sm) * (0.5 + 0.5 * var(--ui-dashboard-nav-detail, 0)));
  transition: opacity var(--ui-motion-fast) var(--ui-ease-out), translate var(--ui-motion-fast) var(--ui-ease-out);
}

.ui-dashboard-nav-item__action:focus-visible,
.ui-dashboard-nav-item[data-active] > .ui-dashboard-nav-item__entry {
  --ui-dashboard-nav-detail: 1;
}

@media (hover: hover) {
  .ui-dashboard-nav-item:not([data-active]) > .ui-dashboard-nav-item__entry .ui-dashboard-nav-item__action:hover {
    --ui-dashboard-nav-detail: 1;
  }
}

.ui-dashboard-nav-item__entry .ui-dashboard-nav-item__expander { flex: none; }

.ui-dashboard-nav-item__chevron,
.ui-dashboard-nav-item__expander :deep(svg) {
  flex: none;
  inline-size: var(--ui-control-size-icon);
  block-size: var(--ui-control-size-icon);
}

.ui-dashboard-nav-item__chevron,
.ui-dashboard-nav-item__expander :deep(svg),
.ui-dashboard-nav-item__toggle :deep(svg) {
  transition: rotate var(--ui-motion-fast) var(--ui-ease-out);
}

.ui-dashboard-nav-item__action[aria-expanded="true"] .ui-dashboard-nav-item__chevron,
.ui-dashboard-nav-item__expander[aria-expanded="true"] :deep(svg),
.ui-dashboard-nav-item__toggle[aria-expanded="true"] :deep(svg) {
  rotate: 90deg;
}

@container ui-dashboard (inline-size > 42rem) {
  .ui-dashboard-nav-item__entry .ui-dashboard-nav-item__action {
    padding-inline-start: var(--ui-space-lg);
    transition: padding-inline-start var(--ui-motion-standard) var(--ui-ease-out);
  }

  .ui-dashboard-nav-item__label {
    overflow: clip;
    transition: opacity var(--ui-motion-fast) var(--ui-ease-out), visibility 0s;
  }

  .ui-dashboard-nav-item__label:not([data-described]) > .ui-dashboard-nav-item__name {
    white-space: nowrap;
  }

  .ui-dashboard-nav-item[data-collapsed] > .ui-dashboard-nav-item__entry .ui-dashboard-nav-item__action {
    padding-inline-start: max(0px, calc((var(--ui-dashboard-sidebar-rail-width) - 2 * var(--ui-space-md)
      - var(--ui-frame-border-width) - var(--ui-dashboard-nav-media-size)) / 2));
    padding-inline-end: 0;
  }

  .ui-dashboard-nav-item[data-collapsed] > .ui-dashboard-nav-item__entry .ui-dashboard-nav-item__label {
    visibility: hidden;
    opacity: 0;
    transition-delay: 0s, var(--ui-motion-fast);
  }

  .ui-dashboard-nav-item[data-collapsed] > .ui-dashboard-nav-item__entry :is(.ui-dashboard-nav-item__chevron, .ui-dashboard-nav-item__expander),
  .ui-dashboard-nav-item[data-collapsed] > .ui-dashboard-nav-item__children,
  .ui-dashboard-nav-item[data-collapsed] > .ui-dashboard-nav-item__row > .ui-dashboard-nav-item__toggle {
    display: none;
  }
}

.ui-dashboard-nav-item__row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  padding-inline-start: var(--ui-space-xs);
}

.ui-dashboard-nav-item__toggle {
  color: var(--ui-dashboard-nav-chevron-color, var(--ui-color-text));
}

:slotted(:is(a, button)) {
  display: flex;
  box-sizing: border-box;
  align-items: center;
  gap: 0.625rem;
  min-block-size: var(--ui-dashboard-nav-item-height, var(--ui-control-height));
  inline-size: 100%;
  padding: var(--ui-dashboard-nav-item-padding-block, var(--ui-space-sm)) var(--ui-control-padding-inline);
  border: 0;
  border-radius: var(--ui-control-radius);
  background: transparent;
  color: var(--ui-color-text);
  font: inherit;
  font-size: var(--ui-dashboard-nav-item-font-size, var(--ui-font-size-body));
  text-align: start;
  text-decoration: none;
  overflow-wrap: anywhere;
  cursor: pointer;
}

@media (hover: hover) {
  :slotted(:is(a, button):where(:hover:not(:--ui-feedback-suppressed))) {
    background: var(--ui-color-surface-hover);
  }
}

:slotted(:is(a, button):where([aria-current]:not([aria-current="false"]))) {
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
  font-weight: 650;
}

.ui-dashboard-nav-item__row :slotted(:is(a, button)) {
  padding-inline-start: var(--ui-space-xs);
  background: transparent;
}

:slotted(:is(a, button):is(:disabled, [aria-disabled="true"])) {
  color: var(--ui-color-disabled);
  cursor: var(--ui-input-state-cursor, not-allowed);
}

:slotted(:is(a, button):focus-visible) {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}

.ui-dashboard-nav-item__children {
  --ui-dashboard-nav-item-height: var(--ui-control-height-small);
  --ui-dashboard-nav-item-padding-block: var(--ui-space-xs);
  --ui-dashboard-nav-item-font-size: var(--ui-font-size-body-sm);

  display: grid;
  gap: var(--ui-space-2xs);
  margin-block: var(--ui-space-2xs) 0.375rem;
  margin-inline: var(--ui-control-padding-inline) 0;
  padding: 0;
  padding-inline-start: var(--ui-space-xs);
  border-inline-start: 1px solid var(--ui-color-divider);
  list-style: none;
}
</style>
