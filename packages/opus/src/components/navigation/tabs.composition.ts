import { tryCreateSequence } from "@sectile/core/sequence";
import { applyTabsEvent, tryCreateTabsState } from "@sectile/core/tabs";
import { TabsContent, TabsList, TabsRoot, TabsTrigger, type TabsContentSlotProps, type TabsRootSlotProps } from "@sectile/vue/tabs";
import {
  computed, defineComponent, h, inject, mergeProps, nextTick, provide, shallowRef, watch,
  type Component, type ComponentPublicInstance, type InjectionKey, type PropType, type SlotsType, type VNodeChild,
} from "vue";
import { forwardComponentEvents, omitComponentListeners, valueEvent, type ReplaceEventListeners, type ValueEventContext } from "../../component.events";
import type { TransitionHandler } from "../../component-transitions";
import { createHighlightTransition, type HighlightTransitions } from "../selection/selection-options";
import { interactionStyleAttributes } from "../../styles/interaction.state";
import UIButton from "../button/UIButton.vue";
import { useExitContent } from "../shared/exit-content";
import { actionElement } from "../headless/action-source";
import { controlRecipe, controlSizeProp, type ControlSize } from "../shared/control.style";
import UIItemIcon from "../shared/UIItemIcon.vue";
import { renderSegmentLabel, UISelectionThumb } from "../selection/selection-thumb";
import DocumentTabList from "./DocumentTabList.vue";

type StepperActionSlotProps = { readonly targetValue: string | null };

interface StepperContext {
  value(): string;
  blocked(): boolean;
  items(): readonly string[];
  disabledItems(): readonly string[];
  activate(value: string): void;
}
const stepperKey: InjectionKey<StepperContext> = Symbol("SectileOpusStepper");

/**
 * Steps are tabs with manual activation. Opus keeps the value so its previous and
 * next actions can select a step through the public tabs API.
 */
const StepperRoot = defineComponent({
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: { type: String, default: undefined },
    defaultValue: { type: String, default: "" },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => [] },
    disabled: Boolean,
    readonly: Boolean,
    orientation: { type: String as PropType<"horizontal" | "vertical">, default: "horizontal" },
    as: { type: [String, Object, Function] as PropType<string | Component>, default: "div" },
  },
  emits: {
    "update:modelValue": (_value: string) => true,
    activate: (_value: string) => true,
  },
  slots: Object as SlotsType<{ default: (props: TabsRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const controlled = props.modelValue !== undefined;
    const current = shallowRef(controlled ? props.modelValue! : props.defaultValue
      || props.items.find(item => !props.disabledItems.includes(item)) || "");
    watch(() => props.modelValue, value => { if (value !== undefined) current.value = value; });
    const root = shallowRef<ComponentPublicInstance>();
    const update = (value: string) => {
      if (!controlled) current.value = value;
      emit("update:modelValue", value);
    };
    provide(stepperKey, {
      value: () => current.value,
      blocked: () => props.disabled || props.readonly,
      items: () => props.items,
      disabledItems: () => props.disabledItems,
      activate(value) {
        update(value);
        emit("activate", value);
        // The action sits in the panel that closes, so focus follows the newly selected step.
        void nextTick(() => (root.value?.$el as HTMLElement | undefined)
          ?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus());
      },
    });
    return () => h(TabsRoot as Component, mergeProps(attrs, {
      ref: root,
      class: "ui-stepper",
      items: props.items,
      modelValue: current.value,
      disabledItems: props.disabledItems,
      disabled: props.disabled,
      readonly: props.readonly,
      orientation: props.orientation,
      as: props.as,
      activationMode: "manual",
      role: "group",
      "aria-roledescription": "stepper",
      "onUpdate:modelValue": update,
      onActivate: (value: string) => emit("activate", value),
    }), slots);
  },
});

/** Previous or next step, as Core tabs moves to the nearest eligible item without wrapping. */
const StepperAction = defineComponent({
  inheritAttrs: false,
  props: {
    direction: { type: Number as PropType<-1 | 1>, required: true },
  },
  slots: Object as SlotsType<{ default: (props: StepperActionSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = inject(stepperKey);
    if (root === undefined) throw new TypeError("Stepper actions must be used inside UIStepper.");
    const targetValue = computed(() => {
      if (root.blocked()) return null;
      const domain = tryCreateSequence(root.items());
      if (!domain.ok) throw new TypeError(domain.error.message);
      const selected = root.value() || null;
      const state = tryCreateTabsState(domain.value, { current: selected, selected: selected === null ? [] : [selected] });
      if (!state.ok) throw new TypeError(state.error.message);
      const disabledItems = new Set(root.disabledItems());
      const moved = applyTabsEvent(domain.value, state.value, props.direction < 0 ? "previous" : "next", {
        eligible: id => !disabledItems.has(id),
      });
      if (!moved.ok) throw new TypeError(moved.error.message);
      const candidate = moved.value.state.cursor.current;
      return candidate === selected ? null : candidate;
    });
    return () => {
      const target = targetValue.value;
      return h(UIButton, mergeProps(attrs, {
        class: "ui-stepper__action",
        "aria-disabled": target === null ? "true" : undefined,
        "data-disabled": target === null ? "" : undefined,
        "data-target-value": target ?? undefined,
        onClick: (event: MouseEvent) => {
          if (event.defaultPrevented) return;
          if (target === null) event.preventDefault();
          else root.activate(target);
        },
      }), () => slots.default?.({ targetValue: target }));
    };
  },
});

/** Adds an Opus class to a tabs part, so the stepper keeps its own styles. */
function stepperPart(part: Component, className: string): Component {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => h(part, mergeProps(attrs, { class: className }), slots);
    },
  });
}

type TabbedItem = { value: string; label: string; description?: string; disabled?: boolean; icon?: Component; closeLabel?: string };
type TabbedRoot = typeof TabsRoot | typeof StepperRoot;
type PanelSlots = { panel?(state: { item: TabbedItem }): VNodeChild };
type NextLabelSlot = { "next-label"?(state: Pick<StepperActionSlotProps, "targetValue">): VNodeChild };
type DocumentSlots = { actions?(state: Pick<TabsRootSlotProps, "disabled" | "readonly">): VNodeChild; empty?(): VNodeChild };
type DocumentProps = {
  variant?: "segmented" | "document";
};
type TabbedEvents<Root extends TabbedRoot> = {
  "activate": [context: ValueEventContext<string>];
} & (Root extends typeof StepperRoot ? {} : {
  "closeRequest": [context: ValueEventContext<string>];
  "reorderRequest": [context: ValueEventContext<readonly string[]>];
});
type ComposedTabs<Root extends TabbedRoot> = new () => Omit<InstanceType<Root>, "$props" | "$slots" | "$emit"> & {
  $props: ReplaceEventListeners<InstanceType<Root>["$props"], "items" | "asChild" | "onHighlight" | "onActivate", TabbedEvents<Root>> & {
    items: readonly (string | TabbedItem)[];
    label?: string;
    size?: ControlSize;
    transition?: TransitionHandler<HighlightTransitions>;
    unmountOnExit?: boolean;
  } & (Root extends typeof StepperRoot ? object : DocumentProps);
  $slots: PanelSlots & (Root extends typeof StepperRoot ? NextLabelSlot : DocumentSlots);
};

const TabbedPanel = defineComponent({
  inheritAttrs: false,
  props: { part: { type: Object as PropType<Component>, required: true }, unmountOnExit: Boolean },
  setup(props, { attrs, slots }) {
    const panel = shallowRef<HTMLElement>();
    const renderBody = useExitContent(() => props.unmountOnExit, () => panel.value);
    function register(instance: Element | ComponentPublicInstance | null) { panel.value = actionElement(instance); }
    return () => h(props.part, { ...attrs, ref: register }, {
      default: ({ selected }: TabsContentSlotProps) => renderBody(selected) ? slots.default?.() : undefined,
    });
  },
});

function withTabbedComposition<Root extends TabbedRoot>(root: Root, parts: {
  list: Component;
  trigger: Component;
  content: Component;
  thumb?: boolean;
  actions?: boolean;
}): ComposedTabs<Root> {
  return defineComponent({
    inheritAttrs: false,
    props: {
      items: { type: Array as PropType<readonly (string | TabbedItem)[]>, required: true },
      size: controlSizeProp,
      transition: Function as PropType<TransitionHandler<HighlightTransitions>>,
      unmountOnExit: Boolean,
    },
    slots: Object as SlotsType<PanelSlots & NextLabelSlot & DocumentSlots>,
    setup(props, { attrs, slots }) {
      const highlight = createHighlightTransition(() => props.transition);
      const forward = forwardComponentEvents({
        onActivate: ["onActivate", valueEvent<string>],
        onClose: ["onCloseRequest", valueEvent<string>],
        onReorder: ["onReorderRequest", valueEvent<readonly string[]>],
      });
      return () => {
        const { label, variant, onClose, onReorder, ...bindings } = forward(omitComponentListeners(attrs, "onHighlight"));
        const documentTabs = parts.thumb && variant === "document";
        const items = props.items.map(item => typeof item === "string" ? { value: item, label: item } : item);
        const values = items.map(item => item.value);
        const disabled = (bindings.disabledItems ?? bindings["disabled-items"]) as readonly string[] | undefined;
        const disabledItems = [...new Set([...(disabled ?? []), ...items.filter(item => item.disabled).map(item => item.value)])];
        delete bindings["disabled-items"];
        const activationMode = bindings.activationMode ?? bindings["activation-mode"] ?? "manual";
        if (documentTabs) delete bindings["activation-mode"];
        return h(root as Component, {
          ...bindings,
          onHighlight: highlight.change,
          ...(documentTabs ? { class: [bindings.class, "ui-document-tabs"], orientation: "horizontal", activationMode } : {}),
          asChild: false,
          items: values,
          disabledItems,
        }, {
          default: highlight.trackSlot((state: TabsRootSlotProps) => [
            documentTabs ? h(DocumentTabList, {
              items, active: state.value, label: label as string | undefined, disabledItems, size: props.size,
              disabled: state.disabled, readonly: state.readonly,
              onClose: onClose as ((value: string) => void) | undefined,
              onReorder: onReorder as ((values: readonly string[]) => void) | undefined,
            }, { actions: slots.actions }) : h(parts.list, { label, ...(props.size && controlRecipe({ size: props.size }).root) }, () => [
              ...items.map(item => h(parts.trigger, {
                key: item.value, value: item.value, "data-ui-segment": parts.thumb ? item.value : undefined,
                ...interactionStyleAttributes({ selected: state.value === item.value, readonly: state.readonly, disabled: state.disabled }),
              }, () => parts.thumb ? renderSegmentLabel(item) : item.icon
                ? h("span", { class: "ui-tabbed-item__label" }, [h(UIItemIcon, { icon: item.icon }), item.label]) : item.label)),
              parts.thumb && h(UISelectionThumb, { items, value: state.value }),
            ]),
            ...(documentTabs && !items.length ? [h("div", { class: "ui-document-tabs__empty" }, [slots.empty?.()])] : []),
            ...items.map(item => h(TabbedPanel, {
              key: item.value, value: item.value, class: documentTabs ? "ui-document-tabs__panel" : undefined,
              part: parts.content, unmountOnExit: props.unmountOnExit,
            }, () => [
              slots.panel ? slots.panel({ item }) : item.description && h("p", item.description),
              parts.actions && h(StepperAction, { direction: -1, size: props.size ?? "sm", variant: "ghost" }, () => "이전"),
              parts.actions && h(StepperAction, { direction: 1, size: props.size ?? "sm" }, {
                default: ({ targetValue }: StepperActionSlotProps) => slots["next-label"]?.({ targetValue }) ?? "다음",
              }),
            ])),
          ]),
        });
      };
    },
  }) as unknown as ComposedTabs<Root>;
}

export const UITabs = withTabbedComposition(TabsRoot, {
  list: TabsList,
  trigger: TabsTrigger,
  content: TabsContent,
  thumb: true,
});

export const UIStepper = withTabbedComposition(StepperRoot, {
  list: stepperPart(TabsList, "ui-stepper__list"),
  trigger: stepperPart(TabsTrigger, "ui-stepper__step"),
  content: stepperPart(TabsContent, "ui-stepper__content"),
  actions: true,
});
