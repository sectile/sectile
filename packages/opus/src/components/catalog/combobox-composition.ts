import { Check } from "@lucide/vue";
import {
  ComboboxContent, ComboboxEditor, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxResults, ComboboxRoot,
  type ComboboxItemSlotProps, type ComboboxResultsSlotProps, type ComboboxRootProps, type ComboboxRootSlotProps,
} from "@sectile/vue/combobox";
import { computed, defineComponent, h, type Component, type PropType, type SlotsType, type VNodeChild } from "vue";
import { forwardComponentEvents, omitComponentListeners, valueEvent, type ReplaceEventListeners, type ValueEventContext } from "../../component-events";
import type { TransitionHandler } from "../../component-transitions";
import { withClearableControl } from "../clear/with-clearable";
import { definedControlAttrs } from "../control-attrs";
import { controlRecipe, controlSizeProp, type ControlSize } from "../control-recipes";
import { createHighlightTransition, type HighlightTransitions } from "../selection/selection-options";
import UIItemIcon from "../UIItemIcon.vue";
import { withAnimatedOverlayPart } from "./overlay-motion-part";

const SearchInput = withClearableControl(ComboboxInput, "input");
const CustomEditor = withClearableControl(ComboboxEditor, "input");
const Suggestions = withAnimatedOverlayPart(ComboboxContent);

type Instance = InstanceType<typeof ComboboxRoot>;
type ComboboxItemOption = ComboboxRootProps["items"][number] & { readonly icon?: Component };
type DefaultProps = { id?: string; name?: string; form?: string; required?: boolean; placeholder?: string; emptyLabel?: string; size?: ControlSize };
type ComboboxSlots = { editor?(state: { size: ControlSize }): VNodeChild };
type Events = { "accept:selection": [context: ValueEventContext<string>] };
type ComboboxWithDefaults = new () => Omit<Instance, "$props" | "$slots" | "$emit"> & {
  $props: ReplaceEventListeners<Instance["$props"], "items" | "asChild" | "onHighlight" | "onAccept", Events>
    & DefaultProps & { items: readonly ComboboxItemOption[]; transition?: TransitionHandler<HighlightTransitions> };
  $slots: ComboboxSlots;
};

export const ComboboxComposition = defineComponent({
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly ComboboxItemOption[]>, required: true },
    id: String, name: String, form: String, required: { type: Boolean, default: undefined },
    placeholder: String, emptyLabel: { type: String, default: "검색 결과가 없습니다." },
    size: { type: controlSizeProp, default: "md" },
    transition: Function as PropType<TransitionHandler<HighlightTransitions>>,
  },
  slots: Object as SlotsType<ComboboxSlots>,
  setup(props, { attrs, slots }) {
    const itemsByID = computed(() => new Map(props.items.map(item => [item.id, item])));
    const highlight = createHighlightTransition(() => props.transition);
    const forward = forwardComponentEvents({
      onAccept: ["onAccept:selection", valueEvent<string>],
    });
    return () => {
      const root: Component = ComboboxRoot;
      const input = definedControlAttrs({
        id: props.id, name: props.name, form: props.form, required: props.required, placeholder: props.placeholder,
      });
      const sizeAttrs = controlRecipe({ size: props.size }).root;
      return h(root, {
        ...forward(omitComponentListeners(attrs, "onHighlight")),
        onHighlight: highlight.change,
        asChild: false,
        items: props.items,
      }, {
        default: highlight.trackSlot((_state: ComboboxRootSlotProps) => [
          slots.editor ? h(CustomEditor, sizeAttrs, () => slots.editor?.({ size: props.size }))
            : h(SearchInput, { ...input, ...sizeAttrs, placeholder: props.placeholder ?? "검색 또는 선택" }),
          h(Suggestions, null, () => [
            h(ComboboxResults, null, {
              default: ({ items }: ComboboxResultsSlotProps) => items.map(({ id, label }) => {
                const icon = itemsByID.value.get(id)?.icon;
                return h(ComboboxItem, { key: id, value: id }, {
                  default: ({ selected }: ComboboxItemSlotProps) => [
                    icon && h(UIItemIcon, { icon }), label,
                    h("span", { class: "ui-inset-icon ui-option-indicator", "aria-hidden": "true" },
                      selected ? [h(Check)] : []),
                  ],
                });
              }),
            }),
            h(ComboboxEmpty, null, () => props.emptyLabel),
          ]),
        ]),
      });
    };
  },
}) as unknown as ComboboxWithDefaults;
