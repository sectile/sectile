<script setup lang="ts" generic="ID extends string">
import { BlockedIcon } from '../shared/icons'
import { HostPortal } from '@sectile/vue/host-provider'
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch, type CSSProperties } from 'vue'
import type { ReorderInteractionSnapshot as ReorderInteraction } from '@sectile/vue/reorder'
import { getReorderPosition, type ReorderPreviewResult } from './reorder-preview'

const props = defineProps<{
  interaction: ReorderInteraction<ID>
  liftClass?: string
  /**
   * The custom properties of the list, such as `--row-accent`, that the copy under the pointer uses. The copy is drawn
   * outside the list and inherits only the text styles of the item without them.
   */
  liftProperties?: readonly string[]
  pointerOrigin?: { x: number; y: number } | undefined
  /** The function of the root's slot. The copy under the pointer learns the place that the move leads to from it. */
  getPreviewState?: () => ReorderPreviewResult<NoInfer<ID>>
}>()

/** `position` counts the siblings from 1, as in the scope of an item. Without `getPreviewState` it is undefined. */
type LiftItem = { id: ID; label: string; count: number; position: number | undefined }

defineSlots<{
  lift?(props: LiftItem): unknown
  'lift-handle'?(props: LiftItem): unknown
}>()

const rootSelector = '[data-scope$="-reorder"][data-part="root"]'
const itemSelector = '[data-scope$="-reorder"][data-part="item"]'
const marker = useTemplateRef<HTMLElement>('marker')
const lift = shallowRef<LiftItem & { style: CSSProperties }>()
const surroundings = shallowRef<string>()
const blocked = shallowRef<CSSProperties>()
let marked = new Set<HTMLElement>()
let source: HTMLElement | undefined
let grab: { x: number; y: number } | undefined
let frame: number | undefined

function bounds(rect: DOMRect, x = rect.left, y = rect.top): CSSProperties {
  return {
    left: `${x}px`,
    top: `${y}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  }
}

const inherited = [
  'color', 'direction', 'font-family', 'font-feature-settings', 'font-size', 'font-stretch', 'font-style',
  'font-variant-caps', 'font-variant-numeric', 'font-variation-settings', 'font-weight', 'letter-spacing', 'text-align',
  'text-transform', 'white-space', 'word-break', 'word-spacing',
  '--opus-control-size-font', '--opus-control-size-height', '--opus-control-size-icon', '--opus-control-size-padding-block',
  '--opus-control-size-padding-inline', '--opus-control-size-radius',
]

/**
 * What the copy would inherit in the list it was picked up from. It is drawn outside that list, so the element around it
 * states these values again and the copy inherits them there, below any style of its own.
 */
function surroundingsOf(style: CSSStyleDeclaration) {
  // The computed height is a length, which smaller text in the item would inherit as it is. A factor follows each text.
  const factor = Number.parseFloat(style.lineHeight) / Number.parseFloat(style.fontSize)
  return [...inherited, ...props.liftProperties ?? []]
    .map(name => [name, style.getPropertyValue(name)] as const)
    .concat([['line-height', Number.isFinite(factor) ? String(factor) : style.lineHeight]])
    .flatMap(([name, value]) => value ? [`${name}: ${value}`] : []).join('; ')
}

function syncFeedback() {
  const { sourceID, sourceIDs, input, target, allowed, clientPoint } = props.interaction
  const root = marker.value?.closest<HTMLElement>(rootSelector)
  if (!root || sourceID === null || input === null) return clear()

  const items = Array.from(root.querySelectorAll<HTMLElement>(itemSelector)).filter((item) =>
    item.closest(rootSelector) === root && !item.classList.contains('opus-reorder-leave-active'),
  )
  const itemById = new Map(items.map((item) => [item.dataset['value'], item]))
  const active = itemById.get(sourceID)
  if (!active) return clear()

  if (source !== active) {
    source = active
    grab = undefined
  }
  const moving = new Set(sourceIDs ?? [sourceID])
  const nextMarked = new Set(items.filter(item => moving.has(item.dataset['value'] as ID)))
  for (const item of marked) if (!nextMarked.has(item)) item.removeAttribute('data-opus-reorder-source')
  for (const item of nextMarked) item.dataset['opusReorderSource'] = input
  marked = nextMarked

  if (clientPoint) {
    const rect = active.getBoundingClientRect()
    const style = getComputedStyle(active)
    const origin = props.pointerOrigin ?? clientPoint
    // The look of the item as it was picked up; from then on it is dimmed as the source.
    if (!grab) surroundings.value = surroundingsOf(style)
    grab ??= { x: origin.x - rect.left, y: origin.y - rect.top }
    const preview = props.getPreviewState?.()
    lift.value = {
      id: sourceID,
      count: moving.size,
      position: preview?.ok ? getReorderPosition(preview.value, sourceID) : lift.value?.position,
      label: lift.value?.id === sourceID ? lift.value.label : (active.getAttribute('aria-label') ?? active.innerText.trim()),
      style: {
        ...bounds(rect, clientPoint.x - grab.x, clientPoint.y - grab.y),
        borderRadius: `var(--opus-reorder-lift-radius, ${style.borderRadius})`,
        padding: style.padding,
      },
    }
  } else {
    lift.value = undefined
  }

  if (!target || allowed) {
    blocked.value = undefined
    return
  }

  const group = Array.from(root.querySelectorAll<HTMLElement>('[data-opus-reorder-parent]')).find((element) =>
    element.closest(rootSelector) === root && element.dataset['opusReorderParent'] === (target.parentID ?? ''),
  )
  const before = target.beforeID != null ? itemById.get(target.beforeID) : undefined
  const parent = target.parentID === null ? undefined : itemById.get(target.parentID)
  const reference = group ?? before ?? parent
  blocked.value = reference
    ? { ...bounds(reference.getBoundingClientRect()), borderRadius: getComputedStyle(reference).borderRadius }
    : undefined
}

function schedule() {
  if (props.interaction.sourceID === null || frame !== undefined) return
  frame = requestAnimationFrame(() => {
    frame = undefined
    syncFeedback()
  })
}

function clear() {
  if (frame !== undefined) cancelAnimationFrame(frame)
  frame = undefined
  for (const item of marked) item.removeAttribute('data-opus-reorder-source')
  marked.clear()
  source = undefined
  grab = undefined
  lift.value = undefined
  blocked.value = undefined
}

// The reorder root returns focus to an item remounted under another group.
watch(() => props.interaction, ({ sourceID }) => {
  if (sourceID !== null) schedule()
  else clear()
}, { flush: 'post' })

onMounted(() => {
  window.addEventListener('scroll', schedule, { capture: true, passive: true })
  window.addEventListener('resize', schedule)
  schedule()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', schedule, true)
  window.removeEventListener('resize', schedule)
  clear()
})
</script>

<template>
  <span ref="marker" hidden />
  <HostPortal>
    <Transition name="opus-reorder-feedback">
      <div
        v-if="blocked"
        class="opus-reorder-blocked"
        :style="blocked"
        aria-hidden="true"
      >
        <BlockedIcon />
      </div>
    </Transition>
    <div v-if="surroundings" class="opus-reorder-lift-surroundings" :style="surroundings">
      <Transition name="opus-reorder-feedback" appear>
        <div v-if="lift" class="opus-reorder-lift" :class="liftClass" :style="lift.style" aria-hidden="true" inert>
          <span v-if="$slots['lift-handle']" class="opus-reorder-handle-visual">
            <slot name="lift-handle" :id="lift.id" :label="lift.label" :count="lift.count" :position="lift.position" />
          </span>
          <slot name="lift" :id="lift.id" :label="lift.label" :count="lift.count" :position="lift.position"><span>{{ lift.label }}</span></slot>
          <span v-if="lift.count > 1" class="opus-reorder-lift-count">{{ lift.count }}</span>
        </div>
      </Transition>
    </div>
  </HostPortal>
</template>
