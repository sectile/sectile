import { Check } from "@lucide/vue";
import { provideFormControlReset } from "@sectile/vue/form-boundary";
import {
  ComboboxContent, ComboboxEditor, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxResults, ComboboxRoot,
  type ComboboxItemSlotProps, type ComboboxResultsSlotProps, type ComboboxRootProps, type ComboboxRootSlotProps,
} from "@sectile/vue/combobox";
import { computed, defineComponent, h, type Component, type PropType, type SlotsType, type VNodeChild } from "vue";
import { forwardComponentEvents, omitComponentListeners, valueEvent, type ReplaceEventListeners, type ValueEventContext } from "../../component.events";
import type { TransitionHandler } from "../../component-transitions";
import { isSearchMatch } from "../../utils/search-text";
import { useFieldClear } from "../clear/clearable";
import { withClearableControl } from "../clear/clearable.composition";
import { definedControlAttrs } from "../shared/control.attributes";
import { useControlValue } from "../shared/control-model";
import { controlRecipe, controlSizeProp, type ControlSize } from "../shared/control.style";
import { createHighlightTransition, type HighlightTransitions } from "../selection/selection-options";
import UIItemIcon from "../shared/UIItemIcon.vue";
import { withAnimatedOverlayPart } from "../overlay/overlay-part.motion";

const SearchInput = withClearableControl(ComboboxInput, "input");
const CustomEditor = withClearableControl(ComboboxEditor, "input");
const Suggestions = withAnimatedOverlayPart(ComboboxContent);

type Instance = InstanceType<typeof ComboboxRoot>;
type ComboboxItemOption = ComboboxRootProps["items"][number] & { readonly icon?: Component };
type ComboboxMatches = boolean | NonNullable<NonNullable<ComboboxRootProps["policies"]>["matches"]>;
type DefaultProps = { id?: string; name?: string; form?: string; required?: boolean; placeholder?: string; emptyLabel?: string; size?: ControlSize; matches?: ComboboxMatches; unmountOnExit?: boolean };
type ComboboxSlots = { editor?(state: { size: ControlSize }): VNodeChild };
type Events = { "select": [context: ValueEventContext<string>] };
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
    matches: { type: [Boolean, Function] as PropType<ComboboxMatches>, default: true },
    size: { type: controlSizeProp, default: "md" },
    transition: Function as PropType<TransitionHandler<HighlightTransitions>>,
    modelValue: String as PropType<ComboboxRootProps["modelValue"]>,
    policies: Object as PropType<ComboboxRootProps["policies"]>,
    open: { type: Boolean, default: undefined },
    defaultOpen: Boolean,
    unmountOnExit: Boolean,
  },
  emits: { "update:open": (_open: boolean) => true },
  slots: Object as SlotsType<ComboboxSlots>,
  setup(props, { attrs, emit, slots }) {
    const itemsByID = computed(() => new Map(props.items.map(item => [item.id, item])));
    const highlight = createHighlightTransition(() => props.transition);
    const popup = useControlValue(() => props.open, props.defaultOpen, value => emit("update:open", value));
    const clear = useFieldClear();
    provideFormControlReset(() => {
      clear?.reset?.();
      popup.reset();
    });
    const policies = computed(() => {
      if (props.matches === false) return props.policies;
      const matches = typeof props.matches === "function" ? props.matches : isSearchMatch;
      return {
        ...props.policies,
        matches(label: string, query: string, id: string) {
          const selectedLabel = slots.editor || props.modelValue == null ? undefined : itemsByID.value.get(props.modelValue)?.label;
          return matches(label, query === selectedLabel ? "" : query, id);
        },
      };
    });
    const forward = forwardComponentEvents({
      onAccept: ["onSelect", valueEvent<string>],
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
        modelValue: props.modelValue,
        policies: policies.value,
        open: popup.value.value,
        "onUpdate:open": popup.set,
        asChild: false,
        items: props.items,
      }, {
        default: highlight.trackSlot((state: ComboboxRootSlotProps) => {
          const editorAttrs = {
            ...sizeAttrs,
            onClick(event: MouseEvent) {
              if (!event.defaultPrevented && !state.disabled && !state.open) popup.set(true);
            },
          };
          return [
            slots.editor ? h(CustomEditor, editorAttrs, () => slots.editor?.({ size: props.size }))
              : h(SearchInput, { ...input, ...editorAttrs, placeholder: props.placeholder ?? "검색 또는 선택" }),
            h(Suggestions, { unmountOnExit: props.unmountOnExit, contentOpen: state.open }, () => [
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
          ];
        }),
      });
    };
  },
}) as unknown as ComboboxWithDefaults;
