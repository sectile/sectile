import type { FileInputRootEmits, FileInputRootExpose } from "@sectile/vue/form/file-input";
import type { ComponentEventSource, ErrorEventContext, StateTransitionContext, ValueEventContext } from "../../component-events";

export interface FileInputDragTransitionContext extends StateTransitionContext<
  "idle" | "dragging", "enter" | "leave" | "drop" | "cancel" | "unavailable"
> {}

export interface FileInputEvents extends Pick<FileInputRootEmits, "update:modelValue"> {
  "change:dragState": [context: FileInputDragTransitionContext];
  "accept:selection": [context: ValueEventContext<FileInputRootEmits["change"][0]> & {
    readonly detail: { readonly source: FileInputRootEmits["change"][1] | "paste" };
  }];
  "reject:selection": [context: ErrorEventContext<FileInputRootEmits["reject"][0]>];
}

export interface FileInputExpose extends FileInputRootExpose, ComponentEventSource<FileInputEvents> {}
