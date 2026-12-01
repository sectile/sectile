<script setup lang="ts">
import { PopoverRoot, PopoverContent, PopoverPortal } from "@sectile/vue/popover";
import { computed, nextTick, onBeforeUnmount, shallowRef, useId, useTemplateRef, watch, type Component } from "vue";
import type { RouteLocationRaw } from "vue-router";
import { defineComponentHandlers } from "../../component-handlers";
import type { LinkPrefetchProps } from "../link-component";
import { UIAnchor } from "./anchor";
import { useOverlayLayoutMotion } from "./overlay-layout-motion";
import UIItemIcon from "../UIItemIcon.vue";
import UIOpeningIcon from "../UIOpeningIcon.vue";
import { defineRecipe } from "../recipe-variants";

const navigationPopoverRecipe = defineRecipe({
  slots: { root: { class: "ui-navigation-popover" } },
  variants: { width: { wide: { root: { "data-wide": "true" } } } },
});

export interface NavigationMenuEntry extends LinkPrefetchProps {
  id: string;
  label: string;
  href?: string;
  to?: RouteLocationRaw;
  external?: boolean;
  description?: string;
  icon?: Component;
  disabled?: boolean;
  children?: readonly NavigationMenuEntry[];
}

interface LinkGroup {
  id: string;
  label?: string;
  links: readonly NavigationMenuEntry[];
}

const props = defineProps<{
  items: readonly NavigationMenuEntry[];
  label: string;
  current?: string;
}>();
const open = defineModel<boolean>("open", { default: false });
defineSlots<{
  label?(state: { entry: NavigationMenuEntry; open: boolean }): unknown;
}>();

const rail = useTemplateRef<HTMLElement>("rail");
const panel = useTemplateRef<HTMLElement>("panel");
const positionAnchor = useTemplateRef<HTMLElement>("positionAnchor");
const panelID = useId();
const activeID = shallowRef<string>();
const anchor = shallowRef<HTMLElement | null>(null);
let hoverTimer: ReturnType<typeof setTimeout> | undefined;
let pendingFocus: MutationObserver | undefined;

const branches = computed(() => props.items.filter(entry => entry.children?.length && !entry.disabled));
const active = computed(() => branches.value.find(entry => entry.id === activeID.value) ?? branches.value[0]);
const displayed = computed(() => open.value && !!active.value);
const anchorTarget = computed(() => anchor.value ?? rail.value);

function collectGroups(entry: NavigationMenuEntry, label?: string): LinkGroup[] {
  const children = entry.children ?? [];
  const links = children.filter(child => !child.children?.length);
  const groups: LinkGroup[] = links.length ? [{ id: entry.id, label, links }] : [];
  for (const child of children) {
    if (child.children?.length && !child.disabled) {
      groups.push(...collectGroups(child, label ? `${label} / ${child.label}` : child.label));
    }
  }
  return groups;
}

const groups = computed(() => active.value ? collectGroups(active.value) : []);
const widePanel = computed(() =>
  groups.value.length > 1 ||
  groups.value.some(group => group.links.length > 1 && group.links.some(link => link.description)),
);

const motion = useOverlayLayoutMotion(() => panel.value?.parentElement, () => panel.value, {
  open: () => displayed.value,
  trackAnchor: true,
});
watch([anchor, groups], motion.retarget, { flush: "post" });

function cancelHover() {
  clearTimeout(hoverTimer);
}

function scrollRail(event: Event) {
  cancelHover();
  if (!displayed.value || !anchor.value) return;
  const railBounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const triggerBounds = anchor.value.getBoundingClientRect();
  if (triggerBounds.right <= railBounds.left || triggerBounds.left >= railBounds.right) {
    open.value = false;
  }
}

function activate(entry: NavigationMenuEntry, target: HTMLElement, keyboard = false) {
  if (!target.isConnected) return;
  pendingFocus?.disconnect();
  activeID.value = entry.id;
  anchor.value = target;
  open.value = true;
  if (keyboard) {
    void nextTick(() => {
      const links = panel.value;
      const surface = links?.parentElement;
      if (!links || !surface || !displayed.value || active.value?.id !== entry.id) return;

      // The positioner keeps the surface invisible until it has placed the panel.
      const focusWhenVisible = () => {
        if (surface.hidden || surface.inert || getComputedStyle(surface).visibility === "hidden") return;
        observer.disconnect();
        (links.querySelector<HTMLElement>("a[href]") ?? surface).focus({ preventScroll: true });
      };
      const observer = new MutationObserver(focusWhenVisible);
      pendingFocus = observer;
      observer.observe(surface, { attributeFilter: ["style", "hidden", "inert"] });
      focusWhenVisible();
    });
  }
}

function hover(entry: NavigationMenuEntry, event: PointerEvent) {
  if (event.pointerType !== "mouse") return;
  cancelHover();
  if (panel.value?.matches(":focus-within")) return;
  if (!entry.children?.length || entry.disabled) {
    open.value = false;
    return;
  }
  const target = event.currentTarget as HTMLElement;
  if (displayed.value) {
    if (active.value?.id !== entry.id) activate(entry, target);
  }
  else hoverTimer = setTimeout(() => activate(entry, target), 140);
}

function leave(event: PointerEvent) {
  if (event.pointerType !== "mouse") return;
  cancelHover();
  hoverTimer = setTimeout(() => {
    if (!panel.value?.matches(":focus-within")) open.value = false;
  }, 180);
}

function click(entry: NavigationMenuEntry, event: MouseEvent) {
  cancelHover();
  const keyboard = event.detail === 0;
  const mouse = !keyboard && (!("pointerType" in event) || event.pointerType === "mouse");
  if (!mouse && !keyboard && displayed.value && entry.id === active.value?.id) {
    open.value = false;
    return;
  }
  activate(entry, event.currentTarget as HTMLElement, keyboard);
}

function focusPanel(entry: NavigationMenuEntry, event: KeyboardEvent) {
  cancelHover();
  activate(entry, event.currentTarget as HTMLElement, true);
}

function dismiss(reason: string) {
  cancelHover();
  if (reason === "escape") {
    const trigger = anchor.value;
    void nextTick(() => {
      if (!displayed.value) trigger?.focus({ preventScroll: true });
    });
  }
}

function leaveFocus(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !panel.value?.contains(event.relatedTarget)) {
    open.value = false;
  }
}

watch(
  () => branches.value.some(entry => entry.id === activeID.value),
  (available) => {
    if (available) return;
    anchor.value = null;
    activeID.value = undefined;
    open.value = false;
  },
);
watch(displayed, visible => {
  if (!visible) pendingFocus?.disconnect();
});
onBeforeUnmount(() => {
  cancelHover();
  pendingFocus?.disconnect();
});
const popoverHandlers = defineComponentHandlers(PopoverRoot, {
  "onUpdate:open"(value) {
    open.value = value;
  },
  onCloseRequest: dismiss,
});
</script>

<template>
  <PopoverRoot
    :open="displayed && !!positionAnchor"
    :anchor="positionAnchor"
    :label="active?.label ?? label"
    :described-by="null"
    :auto-focus="false"
    :restore-focus="false"
    :interact-outside-exclusions="rail ? [rail] : []"
    side="bottom"
    align="start"
    strategy="fixed"
    tracking="animation-frame"
    :side-offset="6"
    close-on-interact-outside
    v-bind="popoverHandlers"
  >
    <nav ref="rail" class="ui-navigation-rail" :aria-label="label" @pointerenter="cancelHover" @pointerleave="leave">
      <ul class="ui-navigation-rail__items ui-scrollbar" @scroll="scrollRail">
        <li v-for="entry in items" :key="entry.id">
          <button
            v-if="entry.children?.length"
            class="ui-navigation-popover__row ui-opening-trigger"
            type="button"
            :disabled="entry.disabled"
            :aria-expanded="displayed && active?.id === entry.id"
            :aria-controls="panelID"
            @pointerenter="hover(entry, $event)"
            @pointerleave="cancelHover"
            @click="click(entry, $event)"
            @keydown.down.prevent="focusPanel(entry, $event)"
          >
            <slot name="label" :entry="entry" :open="displayed && active?.id === entry.id">
              <UIItemIcon v-if="entry.icon" :icon="entry.icon" />{{ entry.label }}
            </slot>
            <UIOpeningIcon />
          </button>
          <UIAnchor
            v-else
            class="ui-navigation-popover__row"
            :href="entry.href"
            :to="entry.to"
            :external="entry.external"
            :prefetch="entry.prefetch"
            :prefetch-on="entry.prefetchOn"
            :no-prefetch="entry.noPrefetch"
            :disabled="entry.disabled"
            :current="current === entry.id ? 'page' : undefined"
            @pointerenter="hover(entry, $event)"
            @click="open = false"
          ><UIItemIcon v-if="entry.icon" :icon="entry.icon" />{{ entry.label }}</UIAnchor>
        </li>
      </ul>
    </nav>
    <!-- Move the same positioning element between triggers so an open panel keeps its connection. -->
    <Teleport v-if="anchorTarget" :to="anchorTarget">
      <span ref="positionAnchor" class="ui-navigation-popover__anchor" aria-hidden="true" />
    </Teleport>
    <PopoverPortal>
      <PopoverContent
        v-bind="navigationPopoverRecipe({ width: widePanel ? 'wide' : undefined }).root"
        tabindex="-1"
        @pointerenter="cancelHover"
        @pointerleave="leave"
      >
        <div :id="panelID" ref="panel" class="ui-navigation-popover__surface" @focusout="leaveFocus">
          <div :key="active?.id" class="ui-navigation-popover__groups">
            <div v-for="group in groups" :key="group.id">
              <b v-if="group.label" class="ui-navigation-popover__group-label">{{ group.label }}</b>
              <ul class="ui-navigation-popover__links">
                <li v-for="entry in group.links" :key="entry.id">
                  <UIAnchor
                    class="ui-navigation-popover__row"
                    :href="entry.href"
                    :to="entry.to"
                    :external="entry.external"
                    :prefetch="entry.prefetch"
                    :prefetch-on="entry.prefetchOn"
                    :no-prefetch="entry.noPrefetch"
                    :disabled="entry.disabled"
                    :current="current === entry.id ? 'page' : undefined"
                    @click="open = false"
                  >
                    <UIItemIcon v-if="entry.icon" :icon="entry.icon" />
                    <span>{{ entry.label }}<small v-if="entry.description">{{ entry.description }}</small></span>
                  </UIAnchor>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
