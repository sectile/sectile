import { Check, ChevronRight } from "@lucide/vue";
import {
  CascadeListColumn, CascadeListItem, CascadeListItemChevron, CascadeListItemIndicator, CascadeListRoot, CascadeListValue,
  type CascadeListColumnSlotProps, type CascadeListRootProps, type CascadeListRootSlotProps,
} from "@sectile/vue/cascade-list";
import {
  CascadeSelectColumn, CascadeSelectContent, CascadeSelectItem, CascadeSelectItemChevron,
  CascadeSelectItemIndicator, CascadeSelectRoot, CascadeSelectValue,
} from "@sectile/vue/cascade-select";
import { defineComponent, h, type Component, type PropType } from "vue";
import { omitComponentListeners } from "../../component-events";
import type { TransitionHandler } from "../../component-transitions";
import { controlFlag, inputStateAttrs, useInputState } from "../control-attrs";
import { controlRecipe, controlSizeProp, type ControlSize } from "../control-recipes";
import { createHighlightTransition, type HighlightTransitions } from "../selection/selection-options";
import UICascadeSelectTrigger from "./UICascadeSelectTrigger.vue";
import UIItemIcon from "../UIItemIcon.vue";
import { withAnimatedOverlayPart } from "./overlay-motion-part";

const CascadePopup = withAnimatedOverlayPart(CascadeSelectContent);

type CascadeNode = CascadeListRootProps["nodes"][number] & { readonly icon?: Component };
type CascadeOptions = { columnLabels?: readonly string[]; nodes: readonly CascadeNode[]; size?: ControlSize };
type ComposedCascade<Root, Options> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Omit<Instance, "$props" | "$slots" | "$emit"> & {
      $props: Omit<Props, "asChild" | "onHighlight"> & Options & { transition?: TransitionHandler<HighlightTransitions> };
    }
    : Root
  : Root;

function renderCascadeColumns(
  state: CascadeListRootSlotProps,
  textValue: (id: string) => string,
  labels: readonly string[] | undefined,
  nodes: readonly CascadeNode[],
  parts: { column: Component; item: Component; chevron: Component; indicator: Component },
) {
  const icons = new Map(nodes.map(({ id, icon }) => [id, icon]));
  return state.columns.map((_, depth) => h(parts.column, { key: depth, depth, label: labels?.[depth] }, {
    default: ({ items }: CascadeListColumnSlotProps) => items.map(id => h(parts.item, { key: id, value: id }, () => [
      icons.has(id) && h(UIItemIcon, { icon: icons.get(id) }),
      textValue(id),
      h(parts.chevron, null, () => h(ChevronRight, { "aria-hidden": "true" })),
      h(parts.indicator, null, () => h(Check, { "aria-hidden": "true" })),
    ])),
  }));
}

const idText = (id: string) => id;
const listParts = { column: CascadeListColumn, item: CascadeListItem, chevron: CascadeListItemChevron, indicator: CascadeListItemIndicator };
const selectParts = { column: CascadeSelectColumn, item: CascadeSelectItem, chevron: CascadeSelectItemChevron, indicator: CascadeSelectItemIndicator };

function useCascadeRequired(attrs: Record<string, unknown>) {
  return useInputState({
    get required() { return controlFlag(attrs.required); },
    get disabled() { return controlFlag(attrs.disabled); },
    get readonly() { return controlFlag(attrs.readonly); },
  });
}

export const CascadeListComposition = defineComponent({
  name: "UICascadeList",
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  props: { size: controlSizeProp, transition: Function as PropType<TransitionHandler<HighlightTransitions>> },
  setup(props, { attrs }) {
    const { required, editable } = useCascadeRequired(attrs);
    const highlight = createHighlightTransition(() => props.transition);
    return () => {
      const { columnLabels, "column-labels": columnLabelsKebab, ...rootAttrs } = attrs;
      const bindings = {
        ...omitComponentListeners(rootAttrs, "onHighlight"),
        onHighlight: highlight.change,
        ...(props.size && controlRecipe({ size: props.size }).root),
        asChild: false,
        required: required.value && editable.value,
      };
      const labels = (columnLabels ?? columnLabelsKebab) as CascadeOptions["columnLabels"];
      const labelFor = (attrs.textValue ?? attrs["text-value"] ?? idText) as typeof idText;
      return h(CascadeListRoot as Component, bindings, {
        default: highlight.trackSlot((state: CascadeListRootSlotProps) => [
          h(CascadeListValue, null, () => state.valuePath.map(labelFor).join(" / ") || String(attrs.label ?? "")),
          ...renderCascadeColumns(state, labelFor, labels, attrs.nodes as CascadeOptions["nodes"], listParts),
        ]),
      });
    };
  },
}) as unknown as ComposedCascade<typeof CascadeListRoot, CascadeOptions>;

export const CascadeSelectComposition = defineComponent({
  name: "UICascadeSelect",
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  props: { size: controlSizeProp, transition: Function as PropType<TransitionHandler<HighlightTransitions>> },
  setup(props, { attrs }) {
    const { required, editable } = useCascadeRequired(attrs);
    const highlight = createHighlightTransition(() => props.transition);
    return () => {
      const { columnLabels, "column-labels": columnLabelsKebab, placeholder, ...rootAttrs } = attrs;
      const bindings = {
        ...omitComponentListeners(rootAttrs, "onHighlight"),
        onHighlight: highlight.change,
        asChild: false,
        required: required.value && editable.value,
      };
      const labels = (columnLabels ?? columnLabelsKebab) as CascadeOptions["columnLabels"];
      const labelFor = (attrs.textValue ?? attrs["text-value"] ?? idText) as typeof idText;
      return h(CascadeSelectRoot as Component, bindings, {
        default: highlight.trackSlot((state: CascadeListRootSlotProps) => [
          h(UICascadeSelectTrigger, {
            size: props.size,
            "aria-label": attrs.label as string | undefined,
            "aria-description": state.readonly && !state.disabled ? "읽기 전용" : undefined,
            ...inputStateAttrs(state.disabled, state.readonly),
          },
            () => h(CascadeSelectValue, { placeholder: (placeholder ?? "항목 선택") as string })),
          h(CascadePopup, null, () => renderCascadeColumns(state, labelFor, labels, attrs.nodes as CascadeOptions["nodes"], selectParts)),
        ]),
      });
    };
  },
}) as unknown as ComposedCascade<typeof CascadeSelectRoot, CascadeOptions & { placeholder?: string }>;
