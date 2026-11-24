import { StepperContent, StepperList, StepperNext, StepperPrevious, StepperRoot, StepperStep, type StepperActionSlotProps } from "@sectile/vue/stepper";
import { TabsContent, TabsList, TabsRoot, TabsTrigger, type TabsRootSlotProps } from "@sectile/vue/tabs";
import { defineComponent, h, type Component, type PropType, type SlotsType, type VNodeChild } from "vue";
import UIButton from "../button/UIButton.vue";
import UIItemIcon from "../UIItemIcon.vue";
import { renderSegmentLabel, UISelectionThumb } from "../selection/selection-thumb";

type TabbedItem = { value: string; label: string; description?: string; disabled?: boolean; icon?: Component };
type TabbedRoot = typeof TabsRoot | typeof StepperRoot;
type PanelSlots = { panel?(state: { item: TabbedItem }): VNodeChild };
type NextLabelSlot = { "next-label"?(state: Pick<StepperActionSlotProps, "targetValue">): VNodeChild };
type ComposedTabs<Root extends TabbedRoot> = new () => Omit<InstanceType<Root>, "$props" | "$slots"> & {
  $props: Omit<InstanceType<Root>["$props"], "items" | "asChild"> & {
    items: readonly (string | TabbedItem)[];
    label?: string;
  };
  $slots: PanelSlots & (Root extends typeof StepperRoot ? NextLabelSlot : object);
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
    props: { items: { type: Array as PropType<readonly (string | TabbedItem)[]>, required: true } },
    slots: Object as SlotsType<PanelSlots & NextLabelSlot>,
    setup(props, { attrs, slots }) {
      return () => {
        const { label, ...bindings } = attrs;
        const items = props.items.map(item => typeof item === "string" ? { value: item, label: item } : item);
        const values = items.map(item => item.value);
        const disabled = (bindings.disabledItems ?? bindings["disabled-items"]) as readonly string[] | undefined;
        delete bindings["disabled-items"];
        return h(root as Component, {
          ...bindings,
          asChild: false,
          items: values,
          disabledItems: [...new Set([...(disabled ?? []), ...items.filter(item => item.disabled).map(item => item.value)])],
        }, {
          default: (state: TabsRootSlotProps) => [
            h(parts.list, { label }, () => [
              ...items.map(item => h(parts.trigger, {
                key: item.value, value: item.value, "data-ui-segment": parts.thumb ? item.value : undefined,
              }, () => parts.thumb ? renderSegmentLabel(item) : item.icon
                ? h("span", { class: "ui-tabbed-item__label" }, [h(UIItemIcon, { icon: item.icon }), item.label]) : item.label)),
              parts.thumb && h(UISelectionThumb, { items, value: state.value }),
            ]),
            ...items.map(item => h(parts.content, { key: item.value, value: item.value }, () => [
              slots.panel ? slots.panel({ item }) : item.description && h("p", item.description),
              parts.actions && h(StepperPrevious, { asChild: true }, () => h(UIButton, { size: "sm", variant: "ghost" }, () => "이전")),
              parts.actions && h(StepperNext, { asChild: true }, {
                default: ({ targetValue }: StepperActionSlotProps) => h(UIButton, { size: "sm" },
                  () => slots["next-label"]?.({ targetValue }) ?? "다음"),
              }),
            ])),
          ],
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
