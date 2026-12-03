import type { FileInputRootEmits, FileInputRootExpose } from "@sectile/vue/form/file-input";
import type { ErrorEventContext, ValueEventContext } from "../../component-events";
import type { StateTransitionContext } from "../../component-transitions";

export interface FileInputDragTransitionContext extends StateTransitionContext<
  "idle" | "dragging", "enter" | "leave" | "drop" | "cancel" | "unavailable"
> {}

export interface FileInputEvents extends Pick<FileInputRootEmits, "update:modelValue"> {
  "accept:selection": [context: ValueEventContext<FileInputRootEmits["change"][0]> & {
    readonly detail: { readonly source: FileInputRootEmits["change"][1] | "paste" };
  }];
  "reject:selection": [context: ErrorEventContext<FileInputRootEmits["reject"][0]>];
}

export type FileInputExpose = FileInputRootExpose;
