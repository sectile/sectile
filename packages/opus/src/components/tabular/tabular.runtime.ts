import { GridRoot } from '@sectile/vue/grid'
import { TreeGridRoot } from '@sectile/vue/tree-grid'
import { inheritFormComponentMetadata } from '@sectile/vue/form-boundary'
import { defineComponent, getCurrentInstance, h, onMounted, shallowRef, type Component } from 'vue'
import { gridBoundary, withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { useTabularOverflowReveal } from './tabular.connection'

/**
 * A grid cuts long cell text with an ellipsis as the other tabular roots do (`tabular.css`), so its root reveals
 * the cell under the pointer or keyboard focus with the same one set of root listeners. The wrapper adds no
 * expose of its own, so a template ref reaches the same instance it did before.
 */
function withOverflowReveal<Root extends Component>(root: Root): Root {
  return defineComponent({
    inheritAttrs: false,
    ...inheritFormComponentMetadata(root),
    setup(_, { attrs, slots }) {
      const instance = getCurrentInstance()
      const element = shallowRef<HTMLElement>()
      useTabularOverflowReveal(element)
      onMounted(() => { if (instance?.vnode.el instanceof HTMLElement) element.value = instance.vnode.el })
      return () => h(root, attrs, slots)
    },
  }) as unknown as Root
}

const navigationPolicyProps = { eligible: true, boundary: gridBoundary, maxScan: true } as const
// The grid root's editStart, editCommit and editCancel events reach the author unchanged.
export const UIGrid: WithPolicyProps<typeof GridRoot, typeof navigationPolicyProps> = withOverflowReveal(withPolicyProps(GridRoot, navigationPolicyProps))
export const UITreeGrid: WithPolicyProps<typeof TreeGridRoot, typeof navigationPolicyProps> = withPolicyProps(TreeGridRoot, navigationPolicyProps)

export {
  GridRow as UIGridRow,
  GridCell as UIGridCell,
} from '@sectile/vue/grid'
export { default as UIGridEditor } from './UIGridEditor.vue'
export { default as UITabularRows } from './UITabularRows.vue'
export { default as UITabularCopyButton } from './UITabularCopyButton.vue'
export { default as UITabularExportMenu } from './UITabularExportMenu.vue'
export { default as UITabularColumnVisibility } from './UITabularColumnVisibility.vue'
export { default as UITabularExpandAll } from './UITabularExpandAll.vue'
export { default as UITabularFilterControl } from './UITabularFilterControl.vue'
export { default as UITabularFilterPopover } from './UITabularFilterPopover.vue'
export { default as UITabularFilterSummary } from './UITabularFilterSummary.vue'
export type { TabularFilterController, TabularFilterKind, TabularFilterOption } from './tabular.query'
export { useColumnFilter, type ColumnFilterController, type ColumnFilterOptions } from '@sectile/vue/data-table'
export { default as UITabularColumnMenu } from './UITabularColumnMenu.vue'
export { default as UITabularGroupPath } from './UITabularGroupPath.vue'
export { default as UITabularEditTrigger } from './UITabularEditTrigger.vue'
export { default as UITabularTextEditor } from './UITabularTextEditor.vue'
export { default as UITabularNumberEditor } from './UITabularNumberEditor.vue'
export { default as UITabularSelectEditor, type TabularSelectOption } from './UITabularSelectEditor.vue'
export { default as UITabularDateEditor } from './UITabularDateEditor.vue'
export { default as UITabularCheckboxEditor } from './UITabularCheckboxEditor.vue'
export { default as UIDataTable } from './UIDataTable.vue'
export { default as UIDataGrid } from './UIDataGrid.vue'
export type { TableData } from './table-data'
export type { TabularTransferOutcome } from './data-view'
export { createTableData, type LocalTableData } from './local-data'
export { createRemoteTableData, type RemoteTableAnswer, type RemoteTableData, type RemoteTableDataOptions, type RemoteTableRequest } from './remote-data'
export type { TableCell, TableColumn, TableRow } from './table-columns'
export { createTableQueryParams, type TableQueryParamsOptions } from './query-params'
export { createClientTabularResolver, createInitialTabularView, createUITabularSource, type InitialTabularViewOptions, type TabularClientInitialViewInput, type TabularSourceOptions, type TabularSourceResult } from './source'
export {
  createUIDataTableComponents,
  createUIDataGridComponents,
  createUIDataTreeGridComponents,
} from './tabular.components'
export type { TabularGroupSelectionAggregate, TabularRowSelection } from '@sectile/tabular'
export {
  useDataTable,
  useDataTableContext,
  exportDataTable,
  type DataTableExportOptions,
} from '@sectile/vue/data-table'
export {
  useDataGrid,
  useDataGridContext,
  exportDataGrid,
  type DataGridCellRange,
  type DataGridClipboardOptions,
  type DataGridExportOptions,
} from '@sectile/vue/data-grid'
export {
  useDataTreeGrid,
  useDataTreeGridContext,
  exportDataTreeGrid,
  type DataTreeGridCellRange,
  type DataTreeGridClipboardOptions,
  type DataTreeGridExportOptions,
  type DataTreeGridCommand,
} from '@sectile/vue/data-tree-grid'
export {
  TreeGridHeader as UITreeGridHeader,
  TreeGridHeaderCell as UITreeGridHeaderCell,
  TreeGridRow as UITreeGridRow,
  TreeGridGroup as UITreeGridGroup,
  TreeGridCell as UITreeGridCell,
  TreeGridDisclosure as UITreeGridDisclosure,
  TreeGridEditor as UITreeGridEditor,
} from '@sectile/vue/tree-grid'
