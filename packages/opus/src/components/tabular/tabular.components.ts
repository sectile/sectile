import { createDataGridComponents } from '@sectile/vue/data-grid'
import { createDataTableComponents } from '@sectile/vue/data-table'
import { createDataTreeGridComponents } from '@sectile/vue/data-tree-grid'
import { defineComponent, h, mergeProps, type Component } from 'vue'
import { hasCustomControlContent, usesAsChild } from '../shared/control.attributes'
import { useMessages } from '../shared/opus.messages'
import UICheckboxBox from '../selection/UICheckboxBox.vue'
import UITabularColumnAction from './UITabularColumnAction.vue'
import { tabularMessages } from './tabular.messages'

/** Opus grid editors cancel their edit when focus leaves them, unless the author opts out. */
function cancelEditorOnBlur<Part extends Component>(Editor: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => h(Editor, { cancelOnBlur: true, ...attrs }, slots)
    },
  }) as unknown as Part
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
          control: () => h(Control, mergeProps(attrs, { class: 'opus-checkbox__control' }), slots),
        })
      }
    },
  }) as unknown as Part
}

function styleSortTrigger<Part extends Component>(Trigger: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const messages = useMessages('tabular', tabularMessages)
      return () => {
        if (hasCustomControlContent(attrs, slots) || (attrs['as'] != null && attrs['as'] !== 'button')) {
          return h(Trigger, attrs, slots)
        }
        const label = String(attrs['aria-label'] ?? attrs['title'] ?? messages.value.sort(String(attrs['column'])))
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
): ReturnType<typeof createDataTableComponents<Leaf, Group>> {
  const parts = createDataTableComponents(controller)
  return styled(parts, () => ({
    ...parts,
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    SelectionControl: styleSelectionControl(parts.SelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}

export function createUIDataGridComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataGridComponents<Leaf, Group>>[0],
): ReturnType<typeof createDataGridComponents<Leaf, Group>> {
  const parts = createDataGridComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Editor: cancelEditorOnBlur(parts.Editor),
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}

export function createUIDataTreeGridComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataTreeGridComponents<Leaf, Group>>[0],
): ReturnType<typeof createDataTreeGridComponents<Leaf, Group>> {
  const parts = createDataTreeGridComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Editor: cancelEditorOnBlur(parts.Editor),
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}
