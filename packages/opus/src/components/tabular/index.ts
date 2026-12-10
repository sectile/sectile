import { GridRoot } from "@sectile/vue/grid";
import { TreeGridRoot } from "@sectile/vue/tree-grid";
import { valueEvent, withForwardedComponentEvents, type ComponentWithEventListeners, type ValueEventContext } from "../../component.events";
import { gridBoundary, withPolicyProps, type WithPolicyProps } from "../shared/policy.props";

const navigationPolicyProps = { eligible: true, boundary: gridBoundary, maxScan: true } as const;
type GridEvents = {
  "startEdit": [context: ValueEventContext<string>];
  "commitEdit": [context: ValueEventContext<string>];
  "cancelEdit": [context: ValueEventContext<string>];
};
type GridListeners = "onEditStart" | "onEditCommit" | "onEditCancel";
type GridComponent = ComponentWithEventListeners<typeof GridRoot, GridListeners, GridEvents>;
const Grid: GridComponent = withForwardedComponentEvents<typeof GridRoot, GridListeners, GridEvents>(
  GridRoot, () => ({
    onEditStart: ["onStartEdit", valueEvent<string>],
    onEditCommit: ["onCommitEdit", valueEvent<string>],
    onEditCancel: ["onCancelEdit", valueEvent<string>],
  }),
);
export const UIGrid: WithPolicyProps<GridComponent, typeof navigationPolicyProps> = withPolicyProps(Grid, navigationPolicyProps);
export const UITreeGrid: WithPolicyProps<typeof TreeGridRoot, typeof navigationPolicyProps> = withPolicyProps(TreeGridRoot, navigationPolicyProps);

export {
  GridRow as UIGridRow,
  GridCell as UIGridCell,
} from "@sectile/vue/grid";
export { default as UIGridEditor } from "./UIGridEditor.vue";
export { default as UITabularRows } from "./UITabularRows.vue";
export { default as UITabularFilterPopover } from "./UITabularFilterPopover.vue";
export { default as UITabularEditTrigger } from "./UITabularEditTrigger.vue";
export { default as UIDataTable } from "./UIDataTable.vue";
export { default as UIDataGrid } from "./UIDataGrid.vue";
export { createTableData, type TableCell, type TableColumn, type TableData, type TableRow } from "./local.data";
export { createInitialTabularView, createUITabularSource, type InitialTabularViewOptions, type TabularSourceOptions, type TabularSourceResult } from "./source";
export {
  createUIDataTableComponents,
  createUIDataGridComponents,
  createUIDataTreeGridComponents,
} from "./selection.checkbox";
export type { TabularGroupSelectionAggregate, TabularRowSelection } from "@sectile/tabular";
export {
  useDataTable,
  useDataTableContext,
} from "@sectile/vue/data-table";
export {
  useDataGrid,
  useDataGridContext,
} from "@sectile/vue/data-grid";
export {
  useDataTreeGrid,
  useDataTreeGridContext,
  type DataTreeGridCommand,
} from "@sectile/vue/data-tree-grid";
export {
  TreeGridHeader as UITreeGridHeader,
  TreeGridHeaderCell as UITreeGridHeaderCell,
  TreeGridRow as UITreeGridRow,
  TreeGridGroup as UITreeGridGroup,
  TreeGridCell as UITreeGridCell,
  TreeGridDisclosure as UITreeGridDisclosure,
  TreeGridEditor as UITreeGridEditor,
} from "@sectile/vue/tree-grid";
