import { PinInputInput, PinInputRoot, type PinInputRootProps, type PinInputRootSlotProps } from "@sectile/vue/pin-input";
import { defineComponent, h, mergeProps, nextTick, watch, type VNode } from "vue";
import UIFieldClear from "../clear/UIFieldClear.vue";
import { clearRecipe } from "../clear/clear-recipe";
import { controlFlag, useFieldClear } from "../clear/clearable";
import { withClearableModel } from "../clear/with-clearable";
import { withPolicyProps, type ClearablePolicyComponent } from "../policy-props";
import { useInputState } from "../control-attrs";
import { useCompositeValueForm } from "../form/composite-value";

type PinInputInstance = InstanceType<typeof PinInputRoot>;
type PinInputComponent = new () => Omit<PinInputInstance, "$props" | "$emit"> & {
  $props: Omit<PinInputInstance["$props"], "onComplete"> & { placeholder?: string; onCompletion?: (completed: boolean) => void };
  $emit: InstanceType<typeof PinInputComposition>["$emit"];
};

const inputSelector = '[data-scope="pin-input"][data-part="input"]';
const rootSelector = '[data-scope="pin-input"][data-part="root"]';

const PinInputComposition = defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  props: {
    placeholder: { type: String, default: "◦" },
    length: { type: Number, default: 6 },
    modelValue: String,
    name: String,
    form: String,
    required: { type: Boolean, default: undefined },
    readonly: { type: Boolean, default: undefined },
    disabled: { type: Boolean, default: undefined },
  },
  emits: {
    "update:modelValue": (_value: string) => true,
    completion: (_completed: boolean) => true,
  },
  setup(props, { attrs, slots, emit }) {
    const clear = useFieldClear();
    const { readonly, disabled, editable, attrs: stateAttrs } = useInputState(props);
    const value = () => props.modelValue ?? "";
    const complete = () => Array.from(value()).length === props.length;
    watch(complete, completed => emit("completion", completed));
    const renderForm = useCompositeValueForm(props, {
      values: () => [value()],
      complete,
      focus: inputSelector,
      requiredMessage: "확인 코드의 모든 자리를 입력하세요.",
    });
    let currentState: PinInputRootSlotProps | undefined;
    let defaultParts: { count: number; name: string; placeholder: string; cells: VNode[] } | undefined;

    function paste(event: ClipboardEvent, index: number, count: number, state: PinInputRootSlotProps) {
      if (!editable.value || state.disabled || state.readonly || !event.clipboardData) return;
      event.preventDefault();
      const pasted = Array.from(event.clipboardData.getData("text").trim());
      if (pasted.length === 0) return;
      const current = Array.from(state.value);
      const start = pasted.length >= count ? 0 : Math.min(index, current.length);
      const replacement = pasted.slice(0, count - start);
      const policies = attrs.policies as PinInputRootProps["policies"];
      if (replacement.some((value, offset) => policies?.accept?.(value, start + offset) === false)) return;
      current.splice(start, replacement.length, ...replacement);
      const value = current.join("");
      if (value !== state.value) emit("update:modelValue", value);
      if (event.currentTarget instanceof HTMLInputElement) {
        const root = event.currentTarget.closest(rootSelector);
        void nextTick(() => root?.querySelectorAll<HTMLInputElement>(inputSelector)[Math.min(count - 1, start + replacement.length)]?.focus());
      }
    }

    function defaultCells() {
      const count = props.length;
      const name = typeof attrs.label === "string" ? attrs.label : "인증 코드";
      const { placeholder } = props;
      // Keep the cells and their paste handlers stable when the slot state changes.
      if (defaultParts?.count === count && defaultParts.name === name && defaultParts.placeholder === placeholder) return defaultParts.cells;
      const cells = Array.from({ length: count }, (_, index) => h(PinInputInput, {
        key: index,
        index,
        placeholder,
        "aria-label": `${name} ${count}자리 중 ${index + 1}번째`,
        onPaste: (event: ClipboardEvent) => {
          if (currentState) paste(event, index, count, currentState);
        },
      }));
      defaultParts = { count, name, placeholder, cells };
      return cells;
    }

    return () => {
      // The wrapper reports completion from its own model, including clear and paste.
      const { onComplete: _onComplete, onCompleteOnce: _onCompleteOnce, ...rootAttrs } = attrs;
      const bindings = {
        ...rootAttrs,
        ...stateAttrs.value,
        modelValue: props.modelValue,
        length: props.length,
        "aria-disabled": disabled.value || undefined,
        readonly: readonly.value,
        disabled: disabled.value,
        "onUpdate:modelValue": (value: string) => { if (editable.value) emit("update:modelValue", value); },
      };
      if (controlFlag(attrs.asChild ?? attrs["as-child"])) return renderForm(metadata => h(PinInputRoot, { ...metadata, ...bindings }, slots));
      return renderForm(metadata => h(PinInputRoot, mergeProps({ ...metadata, ...bindings }, {
        ...clearRecipe({ placement: clear?.enabled.value ? "inline" : undefined }).frame,
      }), {
        default: (state: PinInputRootSlotProps) => {
          currentState = state;
          const cells = slots.default?.(state) ?? defaultCells();
          return clear?.enabled.value ? [...cells, h(UIFieldClear)] : cells;
        },
      }));
    };
  },
});

const pinInputPolicyProps = { accept: true } as const;
export const UIPinInput: ClearablePolicyComponent<PinInputComponent, typeof pinInputPolicyProps> =
  withClearableModel(withPolicyProps(PinInputComposition as unknown as PinInputComponent, pinInputPolicyProps), "", {
    label: "인증 코드 지우기",
  });
