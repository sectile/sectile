import { createDataGridComponents } from "@sectile/vue/data-grid";
import { createDataTableComponents } from "@sectile/vue/data-table";
import { createDataTreeGridComponents } from "@sectile/vue/data-tree-grid";
import { defineComponent, h, mergeProps, type Component } from "vue";
import { bindFactoryParts } from "../../component-registration";
import { publicFactories } from "../../public-registry";
import UICheckboxBox from "../selection/UICheckboxBox.vue";
import UITabularColumnAction from "./UITabularColumnAction.vue";

function styleSelectionControl<Part extends Component>(Control: Part, tag: "input" | "button"): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => {
        const asChild = attrs.asChild ?? attrs["as-child"];
        if (
          (asChild != null && asChild !== false) ||
          (attrs.as != null && attrs.as !== tag) ||
          (tag === "button" && slots.default)
        ) {
          return h(Control, attrs, slots);
        }

        // Sectile retains the original control for keyboard interaction and form submission.
        return h(UICheckboxBox, null, {
          control: () => h(Control, mergeProps(attrs, { class: "ui-checkbox__control" }), slots),
        });
      };
    },
  }) as Part;
}

function styleSortTrigger<Part extends Component>(Trigger: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => {
        const asChild = attrs.asChild ?? attrs["as-child"];
        if (slots.default || (asChild != null && asChild !== false) || (attrs.as != null && attrs.as !== "button")) {
          return h(Trigger, attrs, slots);
        }
        const label = String(attrs["aria-label"] ?? attrs.title ?? `${attrs.column} 정렬`);
        return h(Trigger, { ...attrs, asChild: true }, () => h(UITabularColumnAction, { kind: "sort", label }));
      };
    },
  }) as Part;
}

export const createUIDataTableComponents: typeof createDataTableComponents = (controller) => {
  const parts = createDataTableComponents(controller);
  return bindFactoryParts("createDataTableComponents", publicFactories.createDataTableComponents, controller, {
    ...parts,
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    SelectionControl: styleSelectionControl(parts.SelectionControl, "input"),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, "button"),
  });
};

export const createUIDataGridComponents: typeof createDataGridComponents = (controller) => {
  const parts = createDataGridComponents(controller);
  return bindFactoryParts("createDataGridComponents", publicFactories.createDataGridComponents, controller, {
    ...parts,
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, "input"),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, "button"),
  });
};

export const createUIDataTreeGridComponents: typeof createDataTreeGridComponents = (controller) => {
  const parts = createDataTreeGridComponents(controller);
  return bindFactoryParts("createDataTreeGridComponents", publicFactories.createDataTreeGridComponents, controller, {
    ...parts,
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, "input"),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, "button"),
  });
};
