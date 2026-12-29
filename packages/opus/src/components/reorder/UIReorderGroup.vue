<script setup lang="ts" generic="ID extends string">
import { getTreeReorderHierarchy, type TreeReorderState } from '@sectile/core/reorder'
import type { ReorderInteractionSnapshot as ReorderInteraction } from '@sectile/vue/reorder'
import { computed, mergeProps, nextTick, normalizeClass, normalizeStyle, ref, useAttrs, useTemplateRef, watch } from 'vue'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { getTreePosition, type ReorderPreviewResult } from './reorder-preview'
import { ReorderTransitionGroup } from './reorder-transition-group'

defineOptions({ inheritAttrs: false })

/** `position` counts the siblings from 1, as in the scope of an item. During a move it is the place the move leads to. */
type PreviewItem = { id: ID; level: number; position: number }
const reorderGroupRecipe = defineRecipe({
  slots: { shell: { class: 'opus-reorder-group-shell' }, group: { class: 'opus-reorder-group' } },
  variants: {
    layout: attributeVariants(['shell', 'group'], ['data-layout'], ['list', 'grid', 'horizontal', 'wrap']),
    frame: { outlined: { group: { 'data-framed': 'true' } } },
  },
  defaults: { layout: 'list' },
})

const props = withDefaults(defineProps<{
  as?: string
  layout?: 'list' | 'grid' | 'horizontal' | 'wrap'
  previewItemClass?: string
  parentId?: NoInfer<ID> | null
  treeNodes?: TreeReorderState<ID>['nodes']
  framed?: boolean
  minRows?: number
  interaction?: ReorderInteraction<ID>
  getPreviewState?: () => ReorderPreviewResult<NoInfer<ID>>
}>(), { as: 'div', layout: 'list', minRows: 2 })
const styles = computed(() => reorderGroupRecipe({ layout: props.layout, frame: props.framed ? 'outlined' : undefined }))
const groupRole = computed(() => ['div', 'ol', 'ul'].includes(props.as) ? 'presentation' : undefined)

defineSlots<{
  default?(scope: { items: readonly PreviewItem[] }): unknown
  preview?(props: PreviewItem): unknown
  'preview-handle'?(props: PreviewItem): unknown
}>()

const attrs = useAttrs()
const projection = useTemplateRef<{ $el: HTMLElement }>('projection')
const showPreview = ref(false)
const sourceId = computed(() => props.interaction?.sourceID ?? null)
const ghostIds = computed<ReadonlySet<ID>>((previous) => {
  const source = sourceId.value
  if (source === null) return showPreview.value && previous ? previous : new Set()
  const ids = props.interaction?.sourceIDs ?? [source]
  return previous?.size === ids.length && ids.every(id => previous.has(id)) ? previous : new Set(ids)
})
const projectionClass = computed(() => normalizeClass(attrs.class))
const projectionStyle = computed<Record<string, string | number>>((previous) => {
  const style = normalizeStyle([attrs.style, { '--opus-reorder-min-rows': props.minRows }]) as Record<string, string | number>
  const properties = Object.keys(style)
  if (previous && properties.length === Object.keys(previous).length &&
    properties.every((property) => Object.is(style[property], previous[property]))) return previous
  return style
})

watch(() => sourceId.value !== null, async (active, _, onCleanup) => {
  if (active) {
    showPreview.value = true
    return
  }
  if (!showPreview.value) return

  let interrupted = false
  onCleanup(() => { interrupted = true })
  await nextTick()

  while (!interrupted) {
    const items = Array.from(projection.value?.$el.children ?? [])
      .filter((item) => !item.classList.contains('opus-reorder-leave-active'))
    if (items.some((item) => item.classList.contains('opus-reorder-enter-from'))) {
      // Vue applies the enter target style on a later frame.
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      continue
    }
    const transitions = items
      .flatMap((item) => item.getAnimations())
      .filter((animation) => animation.playState !== 'finished' && 'transitionProperty' in animation &&
        (animation.transitionProperty === 'transform' || animation.transitionProperty === 'opacity'))
    if (!transitions.length) {
      showPreview.value = false
      return
    }
    // Cancellation can replace a transition while the preview is still settling.
    await Promise.allSettled(transitions.map((transition) => transition.finished))
  }
}, { immediate: true })

const previewState = computed(() => {
  // The getter reads the current Sectile state. Interaction snapshots invalidate it.
  if (!showPreview.value || !props.interaction) return
  const result = props.getPreviewState?.()
  if (result?.ok) return result.value
  return undefined
})

function readTreeItems(state: TreeReorderState<ID>): PreviewItem[] {
  const tree = getTreeReorderHierarchy(state)
  if (props.parentId !== undefined) {
    const siblings = props.parentId === null ? tree.roots : tree.childrenOf(props.parentId)
    return (siblings?.ids ?? []).map((id, index) => ({ id, level: 1, position: index + 1 }))
  }
  return tree.preorder().ids.map((id) => ({ id, level: (tree.depthOf(id) ?? 0) + 1, position: getTreePosition(tree, id) }))
}

const treeItems = computed(() => props.treeNodes ? readTreeItems({ nodes: props.treeNodes }) : [])

function readPreviewItems(): PreviewItem[] {
  const state = previewState.value
  if (!state) return []
  if ('ids' in state) return state.ids.map((id, index) => ({ id, level: 1, position: index + 1 }))
  return readTreeItems(state)
}

const previewItems = computed<PreviewItem[]>((previous) => {
  const items = readPreviewItems()
  // Pointer coordinates can change without changing the projected order. The order and the levels settle the positions.
  if (previous?.length === items.length && previous.every((item, index) =>
    item.id === items[index]?.id && item.level === items[index]?.level,
  )) return previous
  return items
})
</script>

<template>
  <div v-if="getPreviewState" v-bind="styles.shell" role="presentation" :data-preview="showPreview || undefined">
    <ReorderTransitionGroup
      v-bind="mergeProps({ role: groupRole }, $attrs, styles.group)"
      :tag="as"
      name="opus-reorder"
      class="opus-reorder-group--registered"
      :style="{ '--opus-reorder-min-rows': minRows }"
      :data-opus-reorder-parent="parentId === null ? '' : parentId"
      :data-opus-reorder-hierarchy="treeNodes ? '' : undefined"
    >
      <slot :items="treeItems" />
    </ReorderTransitionGroup>
    <!-- Updating forwarded slots for pointer-only changes would restart Vue's active move transitions. -->
    <TransitionGroup
      v-if="showPreview"
      v-memo="[previewItems, ghostIds, as, layout, framed, !!treeNodes, previewItemClass, projectionClass, projectionStyle, !!$slots['preview'], !!$slots['preview-handle']]"
      ref="projection"
      :tag="as"
      name="opus-reorder"
      v-bind="styles.group"
      class="opus-reorder-group--projection"
      :class="projectionClass"
      :style="projectionStyle"
      :data-opus-reorder-hierarchy="treeNodes ? '' : undefined"
      aria-hidden="true"
      inert
    >
      <component
        :is="as === 'ol' || as === 'ul' ? 'li' : 'div'"
        v-for="item in previewItems"
        :key="item.id"
        class="opus-reorder-projected-item"
        :class="previewItemClass"
        :data-opus-reorder-ghost="ghostIds.has(item.id) || undefined"
        :data-opus-reorder-level="treeNodes ? item.level : undefined"
      >
        <span v-if="$slots['preview-handle']" class="opus-reorder-handle-visual">
          <slot name="preview-handle" v-bind="item" />
        </span>
        <slot name="preview" v-bind="item">{{ item.id }}</slot>
      </component>
    </TransitionGroup>
  </div>
  <ReorderTransitionGroup
    v-else
    v-bind="mergeProps({ role: groupRole }, $attrs, styles.group)"
    :tag="as"
    name="opus-reorder"
    :style="{ '--opus-reorder-min-rows': minRows }"
    :data-opus-reorder-parent="parentId === null ? '' : parentId"
    :data-opus-reorder-hierarchy="treeNodes ? '' : undefined"
  >
    <slot :items="treeItems" />
  </ReorderTransitionGroup>
</template>
