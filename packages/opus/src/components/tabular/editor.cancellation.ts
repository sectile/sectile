import type { TabularCellAddress } from "@sectile/tabular";
import type { SemanticDataGridController } from "@sectile/vue/data-grid";
import { defineComponent, h, mergeProps, onScopeDispose, type Component } from "vue";

type EditorController = Pick<SemanticDataGridController, "getSnapshot" | "dispatch" | "subscribeCommands">;
type NativeEditor = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function isNativeEditor(target: EventTarget | null): target is NativeEditor {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}

function matchesEditor(editor: NativeEditor, cell: TabularCellAddress) {
  return editor.getAttribute("data-row-id") === cell.rowID && editor.getAttribute("data-column-id") === cell.columnID;
}

export function withEditorCancellation<Part extends Component>(Editor: Part, controller: EditorController): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      let unsubscribe: (() => void) | undefined;

      function stopTracking() {
        unsubscribe?.();
        unsubscribe = undefined;
      }
      onScopeDispose(stopTracking);

      function trackDraft(event: FocusEvent) {
        const editor = event.currentTarget;
        if (!isNativeEditor(editor) || unsubscribe) return;
        const { edit } = controller.getSnapshot();
        if (edit.kind !== "editing" || !matchesEditor(editor, edit.cell)) return;

        const initialValue = editor.value;
        const initialInvalid = editor.getAttribute("aria-invalid");
        unsubscribe = controller.subscribeCommands(command => {
          if (command.type !== "cancel-edit" && command.type !== "commit-edit") return;
          if (command.cell.rowID !== edit.cell.rowID || command.cell.columnID !== edit.cell.columnID) return;
          stopTracking();
          if (command.type === "cancel-edit") {
            editor.value = initialValue;
            if (initialInvalid === null) editor.removeAttribute("aria-invalid");
            else editor.setAttribute("aria-invalid", initialInvalid);
          }
        });
      }

      function cancelOnFocusout(event: FocusEvent) {
        const editor = event.currentTarget;
        const tracking = unsubscribe;
        if (!isNativeEditor(editor) || !tracking) return;

        // Let native change handlers and the next focus target finish first.
        queueMicrotask(() => {
          if (unsubscribe !== tracking || editor.ownerDocument.activeElement === editor) return;
          const { edit } = controller.getSnapshot();
          if (edit.kind === "editing" && matchesEditor(editor, edit.cell)) {
            controller.dispatch({ type: "cancel-edit", reason: "focus-transfer" });
          }
        });
      }

      return () => h(Editor, mergeProps(attrs, { onFocus: trackDraft, onFocusout: cancelOnFocusout }), slots);
    },
  }) as Part;
}
