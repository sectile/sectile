import { TreeSelectRoot, TreeSelectValue, type TreeSelectValueSlotProps, type TreeSelectSearchRequest, type TreeSelectExpose, type TreeSelectRootSlotProps } from '@sectile/vue/tree-select'
const nodes = [{ id: 'root', parentID: null }, { id: 'leaf', parentID: 'root' }] as const
new TreeSelectRoot({ nodes, modelValue: 'leaf', 'onUpdate:modelValue': value => { const exact: 'root' | 'leaf' | null = value; void exact } })
new TreeSelectRoot({ nodes, selectionMode: 'multiple', modelValue: ['leaf'], 'onUpdate:modelValue': values => { const exact: readonly ('root' | 'leaf')[] = values; void exact } })
new TreeSelectRoot({ nodes, selectedLabel: id => { const exact: 'root' | 'leaf' = id; return exact } })
new TreeSelectRoot({ nodes, selectionMode: 'multiple', selectedLabel: ids => { const exact: readonly ('root' | 'leaf')[] = ids; return exact.join(', ') } })
declare const display: TreeSelectValueSlotProps
const text: string | null = display.label
const visible: boolean = display.visible
void [TreeSelectValue, text, visible]
declare const slot: TreeSelectRootSlotProps<'root' | 'leaf'>
const children: readonly ('root' | 'leaf')[] = slot.getChildren('root'); void children
// @ts-expect-error Rendering ports retain the source ID domain.
slot.isBranch('missing')
// @ts-expect-error Value IDs cannot widen the source node domain.
new TreeSelectRoot({ nodes, modelValue: 'missing' })
// @ts-expect-error The same holds for a list of several.
new TreeSelectRoot({ nodes, selectionMode: 'multiple', modelValue: ['missing'] })
// @ts-expect-error Initial result IDs cannot widen source node IDs.
new TreeSelectRoot({ nodes, matches: ['missing'] })
declare const root: TreeSelectExpose<'root' | 'leaf'>, request: TreeSelectSearchRequest
root.resolveSearch(request, ['leaf'])
// @ts-expect-error Async responses are anchored to the source IDs.
root.resolveSearch(request, ['missing'])
new TreeSelectRoot({ nodes, results: { request, results: ['leaf'] } })
// @ts-expect-error Declarative async responses retain the source ID domain.
new TreeSelectRoot({ nodes, results: { request, results: ['missing'] } })
