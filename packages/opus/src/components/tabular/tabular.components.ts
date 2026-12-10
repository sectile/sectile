import { createDataGridComponents, type DataGridCommand, type DataGridError } from '@sectile/vue/data-grid'
import { createDataTableComponents, type DataTableCommand, type DataTableError } from '@sectile/vue/data-table'
import { createDataTreeGridComponents, type DataTreeGridCommand, type DataTreeGridError } from '@sectile/vue/data-tree-grid'
import { defineComponent, h, mergeProps, type Component } from 'vue'
import { withForwardedComponentEvents, type ComponentWithEventListeners } from '../../component.events'
import { hasCustomControlContent, usesAsChild } from '../shared/control.attributes'
import UICheckboxBox from '../selection/UICheckboxBox.vue'
import { withEditorCancellation } from './editor-cancellation'
import UITabularColumnAction from './UITabularColumnAction.vue'
import { tabularEventRoutes, type TabularEvents } from './tabular.events'

type TabularParts<Parts extends { Root: Component }, Command, Error> = Omit<Parts, 'Root'> & {
  readonly Root: ComponentWithEventListeners<Parts['Root'], 'onCommand' | 'onError', TabularEvents<Command, Error>>
}

function withTabularEvents<Command, Error>() {
  return <Root extends Component>(root: Root) =>
    withForwardedComponentEvents<Root, 'onCommand' | 'onError', TabularEvents<Command, Error>>(
      root, tabularEventRoutes, ['controller', 'refresh'],
    )
}

function styleSelectionControl<Part extends Component>(Control: Part, tag: 'input' | 'button'): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => {
        if (
          usesAsChild(attrs) ||
          (attrs['as'] != null && attrs['as'] !== tag) ||
          (tag === 'button' && slots['default'])
        ) {
          return h(Control, attrs, slots)
        }

        // Sectile retains the original control for keyboard interaction and form submission.
        return h(UICheckboxBox, null, {
          control: () => h(Control, mergeProps(attrs, { class: 'ui-checkbox__control' }), slots),
        })
      }
    },
  }) as unknown as Part
}

function styleSortTrigger<Part extends Component>(Trigger: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => {
        if (hasCustomControlContent(attrs, slots) || (attrs['as'] != null && attrs['as'] !== 'button')) {
          return h(Trigger, attrs, slots)
        }
        const label = String(attrs['aria-label'] ?? attrs['title'] ?? `${attrs['column']} 정렬`)
        return h(Trigger, { ...attrs, asChild: true }, () => h(UITabularColumnAction, { kind: 'sort', label }))
      }
    },
  }) as unknown as Part
}

// The Vue factory returns one suite per controller, and its parts reject another
// controller's Provider. Styling each suite once keeps the same identity per controller.
const styledSuites = new WeakMap<object, object>()
function styled<Suite extends object, Styled extends object>(suite: Suite, style: () => Styled): Styled {
  const cached = styledSuites.get(suite)
  if (cached) return cached as Styled
  const parts = Object.freeze(style())
  styledSuites.set(suite, parts)
  return parts
}

export function createUIDataTableComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataTableComponents<Leaf, Group>>[0],
): TabularParts<ReturnType<typeof createDataTableComponents<Leaf, Group>>, DataTableCommand, DataTableError> {
  const parts = createDataTableComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Root: withTabularEvents<DataTableCommand, DataTableError>()(parts.Root),
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    SelectionControl: styleSelectionControl(parts.SelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}

export function createUIDataGridComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataGridComponents<Leaf, Group>>[0],
): TabularParts<ReturnType<typeof createDataGridComponents<Leaf, Group>>, DataGridCommand, DataGridError> {
  const parts = createDataGridComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Root: withTabularEvents<DataGridCommand, DataGridError>()(parts.Root),
    Editor: withEditorCancellation(parts.Editor, controller),
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}

export function createUIDataTreeGridComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataTreeGridComponents<Leaf, Group>>[0],
): TabularParts<ReturnType<typeof createDataTreeGridComponents<Leaf, Group>>, DataTreeGridCommand, DataTreeGridError> {
  const parts = createDataTreeGridComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Root: withTabularEvents<DataTreeGridCommand, DataTreeGridError>()(parts.Root),
    Editor: withEditorCancellation(parts.Editor, controller),
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}
