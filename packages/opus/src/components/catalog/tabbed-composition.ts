import { StepperContent, StepperList, StepperNext, StepperPrevious, StepperRoot, StepperStep, type StepperActionSlotProps } from "@sectile/vue/stepper";
import { TabsContent, TabsList, TabsRoot, TabsTrigger, type TabsRootSlotProps } from "@sectile/vue/tabs";
import { defineComponent, h, type Component, type PropType, type SlotsType, type VNodeChild } from "vue";
import { forwardComponentEvents, omitComponentListeners, valueEvent, type ReplaceEventListeners, type ValueEventContext } from "../../component-events";
import type { TransitionHandler } from "../../component-transitions";
import { createHighlightTransition, type HighlightTransitions } from "../selection/selection-options";
import { interactionStyleAttributes } from "../../style/interaction-state";
import UIButton from "../button/UIButton.vue";
import { controlRecipe, controlSizeProp, type ControlSize } from "../control-recipes";
import UIItemIcon from "../UIItemIcon.vue";
import { renderSegmentLabel, UISelectionThumb } from "../selection/selection-thumb";
import DocumentTabList from "./DocumentTabList.vue";

type TabbedItem = { value: string; label: string; description?: string; disabled?: boolean; icon?: Component; closeLabel?: string };
type TabbedRoot = typeof TabsRoot | typeof StepperRoot;
type PanelSlots = { panel?(state: { item: TabbedItem }): VNodeChild };
type NextLabelSlot = { "next-label"?(state: Pick<StepperActionSlotProps, "targetValue">): VNodeChild };
type DocumentSlots = { actions?(state: Pick<TabsRootSlotProps, "disabled" | "readonly">): VNodeChild; empty?(): VNodeChild };
type DocumentProps = {
  variant?: "segmented" | "document";
};
type TabbedEvents<Root extends TabbedRoot> = {
  "activate:item": [context: ValueEventContext<string>];
} & (Root extends typeof StepperRoot ? {} : {
  "request:close": [context: ValueEventContext<string>];
  "request:reorder": [context: ValueEventContext<readonly string[]>];
});
type ComposedTabs<Root extends TabbedRoot> = new () => Omit<InstanceType<Root>, "$props" | "$slots" | "$emit"> & {
  $props: ReplaceEventListeners<InstanceType<Root>["$props"], "items" | "asChild" | "onHighlight" | "onActivate", TabbedEvents<Root>> & {
    items: readonly (string | TabbedItem)[];
    label?: string;
    size?: ControlSize;
    transition?: TransitionHandler<HighlightTransitions>;
  } & (Root extends typeof StepperRoot ? object : DocumentProps);
  $slots: PanelSlots & (Root extends typeof StepperRoot ? NextLabelSlot : DocumentSlots);
};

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
    },
    slots: Object as SlotsType<PanelSlots & NextLabelSlot & DocumentSlots>,
    setup(props, { attrs, slots }) {
      const highlight = createHighlightTransition(() => props.transition);
      const forward = forwardComponentEvents({
        onActivate: ["onActivate:item", valueEvent<string>],
        onClose: ["onRequest:close", valueEvent<string>],
        onReorder: ["onRequest:reorder", valueEvent<readonly string[]>],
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
            ...items.map(item => h(parts.content, {
              key: item.value, value: item.value, class: documentTabs ? "ui-document-tabs__panel" : undefined,
            }, () => [
              slots.panel ? slots.panel({ item }) : item.description && h("p", item.description),
              parts.actions && h(StepperPrevious, { asChild: true }, () => h(UIButton, { size: props.size ?? "sm", variant: "ghost" }, () => "이전")),
              parts.actions && h(StepperNext, { asChild: true }, {
                default: ({ targetValue }: StepperActionSlotProps) => h(UIButton, { size: props.size ?? "sm" },
                  () => slots["next-label"]?.({ targetValue }) ?? "다음"),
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
  list: StepperList,
  trigger: StepperStep,
  content: StepperContent,
  actions: true,
});
