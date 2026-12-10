<script lang="ts">
import { PopoverContent } from "@sectile/vue/popover"
import { withAnimatedOverlayPart } from "../overlay/overlay-part.motion"

const NavigationPopoverContent = withAnimatedOverlayPart(PopoverContent)
</script>

<script setup lang="ts">
import { PopoverRoot, PopoverPortal } from "@sectile/vue/popover"
import { computed, nextTick, useId, useTemplateRef, watch } from "vue";
import { defineComponentHandlers } from "../../component-handlers";
import { useDelayedAction } from "../../utils/delayed-action";
import type { NavigationMenuEntry } from "./navigation-menu.contracts";
import { actionElement } from "../headless/action-source"
import { UIAnchor } from "./anchor";
import { useSharedOverlay } from "../overlay/shared-overlay"
import UIItemIcon from "../shared/UIItemIcon.vue";
import UIOpeningIcon from "../shared/UIOpeningIcon.vue";
import { defineRecipe } from "../shared/recipe-variants";

const navigationPopoverRecipe = defineRecipe({
  slots: { root: { class: "ui-navigation-popover" } },
  variants: { width: { wide: { root: { "data-wide": "true" } } } },
});

interface LinkGroup {
  id: string;
  label?: string;
  links: readonly NavigationMenuEntry[];
}

const props = defineProps<{
  items: readonly NavigationMenuEntry[];
  label: string;
  current?: string;
  disabledItems?: readonly string[];
  disabled?: boolean;
  unmountOnExit?: boolean;
}>();
const emit = defineEmits<{ invoke: [id: string] }>();
const open = defineModel<boolean>("open", { default: false });
defineSlots<{
  label?(state: { entry: NavigationMenuEntry; open: boolean }): unknown;
}>();

const rail = useTemplateRef<HTMLElement>("rail");
const panel = useTemplateRef<InstanceType<typeof NavigationPopoverContent>>("panel")
const panelElement = () => actionElement(panel.value)
const panelID = useId();
const overlay = useSharedOverlay<string>({ open })
const { active: target, anchor } = overlay;
const { schedule: scheduleHover, cancel: cancelHover } = useDelayedAction();

const disabledItems = computed(() => new Set(props.disabledItems));
const disabled = (entry: NavigationMenuEntry) => props.disabled || entry.disabled || disabledItems.value.has(entry.id);
const branches = computed(() => props.items.filter(entry => entry.children?.length && !disabled(entry)));
const active = computed(() => branches.value.find(entry => entry.id === target.value?.value) ?? branches.value[0]);
const displayed = computed(() => open.value && !!active.value);
const anchorTarget = computed(() => anchor.value ?? rail.value);

function collectGroups(entry: NavigationMenuEntry, label?: string): LinkGroup[] {
  const children = entry.children ?? [];
  const links = children.filter(child => !child.children?.length);
  const groups: LinkGroup[] = links.length ? [{ id: entry.id, label, links }] : [];
  for (const child of children) {
    if (child.children?.length && !disabled(child)) {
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
  if (!overlay.activate(entry.id, target)) return;
  if (keyboard) {
    overlay.focusPanel(panelElement, panel => panel.querySelector<HTMLElement>("a[href]"))
  }
}

function hover(entry: NavigationMenuEntry, event: PointerEvent) {
  if (event.pointerType !== "mouse") return;
  cancelHover();
  if (panelElement()?.matches(":focus-within")) return
  if (!entry.children?.length || disabled(entry)) {
    open.value = false;
    return;
  }
  const target = event.currentTarget as HTMLElement;
  if (displayed.value && active.value?.id === entry.id) return;
  scheduleHover(() => {
    if (branches.value.some(branch => branch.id === entry.id) && !panelElement()?.matches(":focus-within")) {
      activate(entry, target);
    }
  }, displayed.value ? 0 : 140);
}

function leave(event: PointerEvent) {
  if (event.pointerType !== "mouse") return;
  scheduleHover(() => {
    if (!panelElement()?.matches(":focus-within")) open.value = false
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

function follow(entry: NavigationMenuEntry) {
  if (disabled(entry)) return;
  open.value = false;
  emit("invoke", entry.id);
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
  if (event.relatedTarget instanceof Node && !panelElement()?.contains(event.relatedTarget)) {
    open.value = false;
  }
}

watch(
  () => branches.value.some(entry => entry.id === target.value?.value),
  (available) => {
    if (!available) overlay.reset();
  },
);
const popoverHandlers = defineComponentHandlers(PopoverRoot, {
  "update:open"(value) {
    open.value = value;
  },
  closeRequest: dismiss,
});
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
            :disabled="disabled(entry)"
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
            :disabled="disabled(entry)"
            :current="current === entry.id ? 'page' : undefined"
            @pointerenter="hover(entry, $event)"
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
        @pointerenter="cancelHover"
        @pointerleave="leave"
        @focusout="leaveFocus"
      >
        <div :id="panelID" class="ui-navigation-popover__groups">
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
