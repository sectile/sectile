<script lang="ts">
import { Comment, Fragment, Text, Transition, computed, defineComponent, h, inject, isVNode, mergeProps, renderSlot, type Component, type PropType, type SlotsType, type VNode } from "vue";
import type { RouteLocationRaw } from "vue-router";
import UISpinner from "../progress/UISpinner.vue";
import { buttonRecipe } from "../control-recipes";
import { linkProps, useLinkComponent, type LinkPrefetchProps } from "../link-component";
import { actionFeedback, type ActionBinding } from "../headless/action-binding";
import { createDOMActionSource } from "../headless/action-source";

export interface UIButtonProps extends LinkPrefetchProps {
  type?: "button" | "reset" | "submit";
  disabled?: boolean;
  loading?: boolean;
  action?: ActionBinding;
  block?: boolean;
  label?: string;
  icon?: Component;
  trailingIcon?: Component;
  variant?: "solid" | "soft" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  href?: string;
  to?: RouteLocationRaw;
  target?: string;
  rel?: string;
  download?: string | boolean;
  external?: boolean;
}

function hasContent(content: unknown): boolean {
  if (Array.isArray(content)) return content.some(hasContent);
  if (typeof content === "string") return Boolean(content.trim());
  if (!isVNode(content)) return typeof content === "number";
  if (content.type === Text || content.type === Fragment) return hasContent(content.children);
  return content.type !== Comment;
}

export default defineComponent({
  inheritAttrs: false,
  props: {
    type: { type: String as PropType<UIButtonProps["type"]>, default: "button" },
    disabled: Boolean,
    loading: Boolean,
    action: Object as PropType<ActionBinding>,
    block: Boolean,
    label: String,
    icon: [Object, Function] as PropType<Component>,
    trailingIcon: [Object, Function] as PropType<Component>,
    variant: { type: String as PropType<UIButtonProps["variant"]>, default: "solid" },
    size: { type: String as PropType<UIButtonProps["size"]>, default: "md" },
    href: linkProps.href,
    to: linkProps.to,
    target: String,
    rel: String,
    download: [String, Boolean],
    external: Boolean,
    prefetch: linkProps.prefetch,
    prefetchOn: linkProps.prefetchOn,
    noPrefetch: linkProps.noPrefetch,
  },
  emits: { click: (_event: MouseEvent) => true },
  slots: Object as SlotsType<{ default?: () => VNode[]; leading?: () => VNode[]; trailing?: () => VNode[]; loading?: () => VNode[] }>,
  setup(props, { attrs, emit, slots }) {
    const linkComponent = useLinkComponent();
    const destination = computed(() => props.to ?? props.href);
    const isLink = computed(() => destination.value != null);
    const command = computed(() => !isLink.value && props.type === "button" ? props.action : undefined);
    const parentFeedback = inject(actionFeedback, undefined);
    const pending = computed(() => props.loading || Boolean(command.value?.pending.value || parentFeedback?.value));
    const unavailable = computed(() => props.loading || command.value?.canInvoke.value === false);
    let target: HTMLElement | undefined;
    const source = createDOMActionSource({ focusTarget: () => target, feedbackTarget: () => target });
    const nativeHref = computed(() => typeof destination.value === "string" ? destination.value : props.href);
    const routerLink = computed(() => isLink.value && !props.disabled && !props.loading
      && (props.download == null || props.download === false) ? linkComponent : null);
    const linkDisabled = computed(() => isLink.value && (props.disabled || props.loading
      || (!routerLink.value && nativeHref.value == null)));
    const elementProps = computed(() => {
      if (!isLink.value) return { type: props.type, disabled: props.disabled };

      if (routerLink.value) {
        return {
          to: destination.value,
          target: props.target,
          rel: props.rel,
          external: props.external,
          prefetch: props.prefetch,
          prefetchOn: props.prefetchOn,
          noPrefetch: props.noPrefetch,
        };
      }

      if (linkDisabled.value) return { role: "link", tabindex: -1 };

      return {
        href: nativeHref.value,
        target: props.target,
        rel: props.rel ?? (props.target === "_blank" ? "noopener noreferrer" : undefined),
        download: props.download,
      };
    });

    function onClick(event: MouseEvent) {
      if (props.loading || props.disabled || linkDisabled.value) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const action = command.value;
      if (action) target = event.currentTarget as HTMLElement;
      emit("click", event);
      if (!event.defaultPrevented && !props.disabled && !props.loading && action?.canInvoke.value) {
        return action.invoke(source);
      }
    }

    return () => {
      const label = renderSlot(slots, "default");
      const leading = renderSlot(slots, "leading", {}, () => props.icon ? [h(props.icon, { focusable: false })] : []);
      const trailing = renderSlot(slots, "trailing", {}, () => props.trailingIcon ? [h(props.trailingIcon, { focusable: false })] : []);
      const hasLeading = hasContent(leading);
      const hasTrailing = hasContent(trailing);
      const iconOnly = hasLeading !== hasTrailing && !hasContent(label);
      const content = h("span", { class: "ui-button__content", "data-hidden": pending.value || undefined }, [
        hasLeading ? h("span", { class: "ui-button__icon", "aria-hidden": true }, [leading]) : null,
        label,
        hasTrailing ? h("span", { class: "ui-button__icon", "aria-hidden": true }, [trailing]) : null,
      ]);
      const spinner = h(Transition, { name: "ui-button-loading" }, () => pending.value
        ? h("span", { class: "ui-button__spinner", "aria-hidden": true }, [
          h("span", { class: "ui-button__icon" }, [renderSlot(slots, "loading", {},
            () => [h(UISpinner, { variant: iconOnly ? "spoke" : "wave" })])]),
        ])
        : null);
      const rootProps = mergeProps({
        ...attrs, ...elementProps.value,
        ...(props.label !== undefined ? { "aria-label": props.label } : {}),
        ...(pending.value ? { "aria-busy": true } : {}),
        ...(unavailable.value || linkDisabled.value ? { "aria-disabled": true } : {}),
      }, buttonRecipe({
        interaction: props.disabled || linkDisabled.value && !props.loading ? "disabled" : undefined,
        activity: pending.value ? "loading" : undefined,
        width: props.block && !iconOnly ? "block" : undefined,
        appearance: props.variant,
        size: props.size,
        shape: iconOnly ? "square" : undefined,
      }).root, routerLink.value ? { onClickCapture: onClick } : { onClick });

      if (routerLink.value) return h(routerLink.value, rootProps, { default: () => [content, spinner] });
      return h(isLink.value ? "a" : "button", rootProps, [content, spinner]);
    };
  },
});
</script>

<style scoped>
.ui-button {
  --ui-button-fill: var(--ui-color-accent);
  --ui-button-ink: var(--ui-color-on-accent);
  --ui-button-border: transparent;
  --ui-button-hover: var(--ui-color-accent-hover);
  --ui-button-pressed: var(--ui-color-accent-active);

  position: relative;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-inline-size: 100%;
  min-block-size: var(--ui-control-size-height);
  border: 1px solid var(--ui-button-border);
  border-radius: var(--ui-control-size-radius);
  background: var(--ui-button-fill);
  color: var(--ui-button-ink);
  font: 600 var(--ui-control-size-font)/1.35 var(--ui-font-sans);
  text-decoration: none;
  overflow-wrap: anywhere;
  cursor: pointer;
  transition: background-color var(--ui-motion-fast) var(--ui-ease-out);
}

.ui-button[data-block] {
  display: flex;
  inline-size: 100%;
}

.ui-button[data-ui-control-shape="square"] {
  border-radius: var(--ui-button-icon-radius, 50%);
}

.ui-button[data-variant="soft"],
.ui-button[data-variant="outline"],
.ui-button[data-variant="ghost"] {
  --ui-button-ink: var(--ui-color-text);
  --ui-button-hover: var(--ui-color-surface-hover);
  --ui-button-pressed: var(--ui-color-surface-active);
}

.ui-button[data-variant="soft"] {
  --ui-button-ink: var(--ui-color-accent);
  --ui-button-fill: var(--ui-color-accent-soft);
  --ui-button-hover: color-mix(in srgb, var(--ui-color-accent) 17%, var(--ui-color-surface));
  --ui-button-pressed: color-mix(in srgb, var(--ui-color-accent) 24%, var(--ui-color-surface));
}

.ui-button[data-variant="outline"] {
  --ui-button-fill: var(--ui-color-surface);
  --ui-button-border: var(--ui-color-border);
}

.ui-button[data-variant="ghost"] {
  --ui-button-fill: transparent;
}

.ui-button:not(:disabled, [data-disabled], [data-loading], [data-readonly]):hover {
  background: var(--ui-button-hover);
}

.ui-button:not(:disabled, [data-disabled], [data-loading], [data-readonly]):active,
.ui-button:not(:disabled, [data-disabled])[aria-pressed="true"] {
  background: var(--ui-button-pressed);
}

.ui-button:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}

.ui-button[data-variant="solid"]:focus-visible {
  outline-color: var(--ui-color-on-accent);
}

.ui-button:is(:disabled, [data-disabled]) {
  background: var(--ui-input-state-surface, var(--ui-color-surface-muted));
  color: var(--ui-input-state-ink, var(--ui-color-disabled));
  cursor: not-allowed;
}

.ui-button[data-readonly]:not(:disabled, [data-disabled]) {
  background: var(--ui-input-state-surface);
  color: var(--ui-color-text);
  cursor: var(--ui-input-state-cursor);
}

.ui-button[data-readonly][aria-pressed="true"]:not(:disabled, [data-disabled]) {
  border-color: var(--ui-color-accent);
}

.ui-button:not(:disabled, [data-disabled])[data-loading] {
  cursor: progress;
}

.ui-button__content {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
}

.ui-button__content[data-hidden] {
  opacity: 0;
}

.ui-button__icon {
  display: grid;
  flex: none;
  place-items: center;
  inline-size: var(--ui-control-size-icon);
  block-size: var(--ui-control-size-icon);
  font-size: var(--ui-control-size-icon);
  line-height: 1;
}

.ui-button__icon :deep(svg) {
  inline-size: 100%;
  block-size: 100%;
}

.ui-button__spinner {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  .ui-button__content,
  .ui-button-loading-enter-active,
  .ui-button-loading-leave-active {
    transition:
      opacity var(--ui-motion-fast) var(--ui-ease-out),
      transform var(--ui-motion-standard) var(--ui-ease-out);
  }

  .ui-button__content[data-hidden] {
    transform: translateY(-0.25rem) scale(0.92);
  }

  .ui-button-loading-enter-from,
  .ui-button-loading-leave-to {
    opacity: 0;
    transform: translateY(0.375rem) scale(0.65);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-button-loading-leave-active {
    opacity: 0;
  }
}
</style>
