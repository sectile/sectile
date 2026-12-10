import { Check, X } from "@lucide/vue";
import { applyEditableEvent } from "@sectile/core/editable";
import {
  EditableArea,
  EditableCancelTrigger,
  EditableInput,
  EditablePreview,
  EditableRoot,
  EditableSubmitTrigger,
  type EditableRootProps,
  type EditableRootSlotProps,
} from "@sectile/vue/editable";
import { defineComponent, h, useId, type PropType } from "vue";
import { withControlModel } from "../clear/clearable.composition";
import { definedControlAttrs, type FormControlProps } from "../shared/control.attributes";
import { useLabelLanguage } from "../shared/control-labels";
import { controlRecipe, controlSizeProp, type ControlSize } from "../shared/control.style";
import { withPolicyProps, type WithPolicyProps } from "../shared/policy-props";
import { iconButtonPart } from "../button/icon-button.composition";

type EditableInstance = InstanceType<typeof EditableRoot>;
type EditableCompositionInstance = new () => Omit<EditableInstance, "$props" | "$slots"> & {
  $props: Omit<EditableInstance["$props"], "asChild"> & FormControlProps & {
    placeholder?: string;
    size?: ControlSize;
    id?: string;
    autocomplete?: string;
    showActions?: boolean;
    invalidMessage?: string;
  };
};

const SaveButton = iconButtonPart(EditableSubmitTrigger, Check, { ko: "편집 저장", en: "Save changes" }, { variant: "ghost" });
const CancelButton = iconButtonPart(EditableCancelTrigger, X, { ko: "편집 취소", en: "Cancel editing" }, { variant: "ghost" });

const EditableComposition = defineComponent({
  inheritAttrs: false,
  props: {
    placeholder: String,
    size: controlSizeProp,
    id: String,
    name: String,
    form: String,
    required: { type: Boolean, default: undefined },
    autocomplete: String,
    showActions: Boolean,
    policies: Object as PropType<EditableRootProps["policies"]>,
    invalidMessage: String,
  },
  setup(props, { attrs }) {
    const messageId = useId();
    const language = useLabelLanguage("ko");
    const defaults = {
      ko: { readonly: "읽기 전용", edit: "편집" },
      en: { readonly: "Read only", edit: "Edit" },
    };

    function focusInvalidPreview(event: Event) {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || !input.hidden) return;
      event.preventDefault();
      input.parentElement?.querySelector<HTMLElement>('[data-part="preview"]')?.focus();
    }

    return () => {
      const { showActions, policies, invalidMessage, size, ...inputProps } = props;
      const labels = defaults[language.value];
      return h(EditableRoot, {
        as: "span",
        ...attrs,
        asChild: false,
        ...definedControlAttrs({ name: props.name, required: props.required, policies }),
      }, {
        default: (state: EditableRootSlotProps) => {
          const invalid = Boolean(invalidMessage && state.editing && !state.disabled && !state.readonly &&
            !applyEditableEvent(state, "commit", policies).ok);
          return [
            h(EditableArea, { as: "span", ...(size && controlRecipe({ size }).root) }, () => [
              h(EditablePreview, {
                as: "button",
                type: "button",
                disabled: state.disabled,
                "data-placeholder": !state.value && !!props.placeholder || undefined,
                "aria-description": state.readonly && !state.disabled ? labels.readonly : undefined,
              }, () => state.value || props.placeholder || labels.edit),
              h(EditableInput, {
                ...definedControlAttrs(inputProps),
                ...(invalid ? { "aria-invalid": true, "aria-errormessage": messageId } : {}),
                onInvalid: focusInvalidPreview,
              }),
              showActions ? h(SaveButton) : null,
              showActions ? h(CancelButton) : null,
            ]),
            invalidMessage ? h("small", {
              id: messageId,
              class: "ui-editable__message",
              "aria-live": "polite",
            }, invalid ? invalidMessage : "") : null,
          ];
        },
      });
    };
  },
}) as unknown as EditableCompositionInstance;

const editablePolicyProps = { normalize: true, validate: true, allowEmpty: ["allowEmpty", true] } as const;
export const UIEditable: WithPolicyProps<typeof EditableComposition, typeof editablePolicyProps> =
  withControlModel(withPolicyProps(EditableComposition, editablePolicyProps), "");
