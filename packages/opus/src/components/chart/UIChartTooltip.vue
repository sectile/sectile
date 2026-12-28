<script setup lang="ts">
import { hitTestChartProjection } from '@sectile/chart/query'
import type { ChartRootProps, ChartRootSlotProps } from '@sectile/vue/chart'
import { computed, inject, onMounted, onUnmounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { clientPointToLocal, clientRectToLocal, elementPositioningFrame, viewportClientFrame } from '../../utils/element-geometry'
import { createResizeTargets } from '../../utils/element-resize'
import { chartStylesKey, chartSwatch } from './chart.style'
import { chartHoverSuspendedKey, chartPointerNavigationKey } from './chart.navigation'
import UIOverlayMotionSurface from '../overlay/UIOverlayMotionSurface.vue'
import { queryChartColumn } from '@sectile/chart/query'
import { chartPolylineIdentities, createSharedChartTooltip, placeChartTooltipHorizontally, placeChartTooltipNearPoint,
  resolveChartTooltip, useChartTooltipHoverKey, type ChartTooltipDatum, type ChartTooltipGroup, type ChartTooltipID,
  type ChartTooltipSide, type ChartTooltipTarget, type ChartTooltipVerticalSide } from './chart-tooltip'
import type { ChartTickFormatter } from './chart-painter'
import { followChartBounds, type ChartBounds } from './chart.motion'
import { chartTooltipDetailsKey } from './chart-data'
import { chartEmphasisKey } from './chart-emphasis'
import { chartMessages } from './chart.messages'
import { useChartFormats } from './chart-format'
import { useMessages } from '../shared/opus.messages'
import { isMotionEnabled } from '../../styles/css-duration'

const props = defineProps<{
  scope: ChartRootSlotProps
  getLabel?: NonNullable<ChartRootProps['dom']>['getAccessibleDatumLabel']
  shared?: boolean
  groupValue?: ChartTooltipGroup
  formatTick?: ChartTickFormatter
  /** Names the tooltip as the cursor datum's description through the chart owner. */
  describe?: (elementID: string | undefined) => void
}>()
defineSlots<{ default?(datum: ChartTooltipDatum): unknown }>()
const messages = useMessages('chart', chartMessages)
const formats = useChartFormats()
const text = computed(() => ({ messages: messages.value, formats: formats.value }))
const getDetails = inject(chartTooltipDetailsKey, undefined)
const styles = inject(chartStylesKey, undefined)
const emphasis = inject(chartEmphasisKey, undefined)
const pointerNavigation = inject(chartPointerNavigationKey, undefined)
const hoverSuspended = inject(chartHoverSuspendedKey, undefined)
const navigating = computed(() => !!pointerNavigation?.value)

type TooltipMode = 'pointer' | 'focus' | 'touch'
const id = useId()
const surface = useTemplateRef<InstanceType<typeof UIOverlayMotionSurface>>('surface')
const content = useTemplateRef<HTMLDivElement>('content')
const mode = ref<TooltipMode>()
const hideForNavigation = computed(() => navigating.value
  || (hoverSuspended?.value === true && (mode.value === undefined || mode.value === 'pointer')))
const focus = shallowRef<HTMLElement>()
const pointer = shallowRef<{ x: number; y: number }>()
const open = ref(false)
// The last described target, kept while the panel fades out.
const active = shallowRef<ChartTooltipTarget>()
const geometry = ref<{ translate: string; width: string; height: string; transformOrigin: string }>()
let placementSide: ChartTooltipSide = 'right'
let placementVertical: ChartTooltipVerticalSide = 'below'
// The latest pointer position over the canvas in projection coordinates, which the panel follows.
let pointerAt: { x: number; y: number } | undefined
let pointerFrame: number | undefined
let presented: ChartBounds | undefined
let followTarget: ChartBounds | undefined
let followFrame: number | undefined
let followTime = 0
let transformOrigin = 'left center'
let host: HTMLElement | null = null
let canvas: HTMLCanvasElement | null = null
const resize = createResizeTargets(positionTooltip)
let listeners: AbortController | undefined
let lastPointerType = ''
let consumedPointer = false

function readCursor() {
  const { controller, state } = props.scope
  return controller ? controller.getSnapshot().state.cursor : state?.cursor
}

const focusedCursor = shallowRef<ReturnType<typeof readCursor>>()
watch(() => props.scope.state?.cursor, () => { focusedCursor.value = readCursor() }, { flush: 'sync' })

// Lines are inspected by x column, so the pointer finds a series anywhere in the plot.
const polylineIDs = computed(() => props.scope.projection ? chartPolylineIdentities(props.scope.projection) : undefined)
const columnTargeting = computed(() => !props.shared && !!polylineIDs.value?.size)
const columnDatum = shallowRef<ChartTooltipID | null>()
let columnLayer: number | undefined
watch([pointer, mode, columnTargeting, () => props.scope.projection, () => props.scope.state?.activeDatum], () => {
  const projection = props.scope.projection
  const point = pointer.value
  const active = props.scope.state?.activeDatum
  if (!columnTargeting.value || mode.value !== 'pointer' || !point || !projection
    // A bar or scatter mark under the pointer wins over the line column in a combined chart.
    || (active != null && !polylineIDs.value?.has(active))) {
    columnDatum.value = undefined
    if (mode.value !== 'pointer') columnLayer = undefined
    return
  }
  const picked = queryChartColumn(projection, { ...point, previousLayerIndex: columnLayer })
  columnLayer = picked?.layerIndex
  columnDatum.value = picked?.id ?? null
}, { flush: 'sync' })

const currentId = computed(() => {
  const state = props.scope.state
  if (mode.value === 'pointer') return columnDatum.value !== undefined ? columnDatum.value : state?.activeDatum
  if (mode.value === 'touch' || mode.value === 'focus') return focusedCursor.value
  return undefined
})
// The renderer emphasizes what the tooltip describes, such as a picked vertex instead of the nearest hit,
// and recedes the other series only for a described datum.
watch(() => mode.value === 'pointer' && !hideForNavigation.value
  ? columnDatum.value !== undefined ? columnDatum.value : props.scope.state?.activeDatum ?? undefined
  : undefined, inspected => {
  if (emphasis) emphasis.inspected.value = inspected
}, { immediate: true, flush: 'sync' })

const hoveredHit = computed(() => {
  const projection = props.scope.projection
  if (mode.value !== 'pointer' && mode.value !== 'touch') return
  if (!pointer.value || !projection || (!projection.diagnostics.aggregateRepresentatives
    && !projection.batches.some(batch => batch.type === 'polygon' || batch.part !== undefined))) return
  const hit = hitTestChartProjection(projection, { ...pointer.value, maximumHits: 1 })[0]
  return hit?.kind === 'aggregate' || hit?.id === currentId.value ? hit : undefined
})
const projection = computed(() => props.scope.projection)
const definition = computed(() => props.scope.definition)
// Adjoining bars are a theme decision, so the host's style says how wide bars are painted.
const adjoining = ref(false)
const paint = computed(() => ({ options: styles?.value.options, adjoining: adjoining.value }))
const sharedGroups = computed(() => props.shared
  ? createSharedChartTooltip({ projection: projection.value, definition: definition.value }, props.groupValue, text.value, paint.value)
  : undefined)
const sharedTarget = computed(() => {
  if (!sharedGroups.value) return
  const id = currentId.value
  if (mode.value === 'focus') return id == null ? undefined : sharedGroups.value.byID.get(id)
  if ((mode.value === 'pointer' || mode.value === 'touch') && pointer.value) {
    return sharedGroups.value.at(pointer.value)
  }
  return undefined
})
const targetKey = computed(() => {
  if (sharedTarget.value) return sharedTarget.value.key
  const hit = hoveredHit.value
  if (hit?.kind === 'aggregate') return `aggregate:${hit.batchIndex}:${hit.primitiveIndex}`
  const id = currentId.value
  if (id != null) return `${typeof id}:${id}`
  return undefined
})
const dismissed = ref<NonNullable<typeof targetKey.value>>()
watch(targetKey, () => { dismissed.value = undefined }, { flush: 'sync' })
const presentedKey = useChartTooltipHoverKey(targetKey, () => mode.value === 'pointer' && open.value)
const target = computed(() => {
  if (hideForNavigation.value) return
  const key = targetKey.value
  if (key == null || key === dismissed.value) return
  if (key !== presentedKey.value) return active.value
  if (sharedTarget.value) return sharedTarget.value
  const candidate = hoveredHit.value ?? currentId.value
  return candidate == null ? undefined
    : resolveChartTooltip(props.scope, candidate, props.getLabel, getDetails, props.formatTick, text.value, paint.value)
})
const shown = computed(() => target.value ?? active.value)
// The renderer marks the described group in the plot, so the marks themselves stay uncovered.
watch(() => target.value?.group, group => {
  if (emphasis) emphasis.group.value = group
}, { immediate: true, flush: 'sync' })
// Tiles and cells already fill their space, so only marks with room around them get a band.
watch(() => {
  const kind = target.value?.datum.markKind
  return kind === 'cell' || kind === 'tile' ? undefined : target.value?.bounds
}, band => {
  if (emphasis) emphasis.band.value = band
}, { immediate: true, flush: 'sync' })

function setMode(next?: TooltipMode) {
  // Sectile can focus its option before the new cursor reaches the Vue slot.
  if (next === 'focus' || next === 'touch') focusedCursor.value = readCursor()
  if (mode.value === next) return
  mode.value = next
  dismissed.value = undefined
}

watch(navigating, active => {
  if (!active) return
  consumedPointer = true
  pointer.value = undefined
  setMode()
}, { flush: 'sync' })

watch(() => hoverSuspended?.value, suspended => {
  if (!suspended || navigating.value) return
  pointer.value = undefined
  setMode()
}, { flush: 'sync' })

function isChartFocus(node: EventTarget | null): node is HTMLElement {
  return node instanceof HTMLElement && (node === host
    || (node.matches('[role="option"]') && node.closest('[data-scope="chart"][data-part="root"]') === host))
}

function projectionPoint(event: MouseEvent) {
  const projection = props.scope.projection
  if (!canvas || !projection) return
  const frame = viewportClientFrame(canvas.getBoundingClientRect(), projection.viewport)
  if (frame) return clientPointToLocal(frame, event.clientX, event.clientY)
  return undefined
}

function bindCanvas() {
  const next = host?.querySelector<HTMLCanvasElement>('canvas[data-scope="chart"][data-part="renderer"]') ?? null
  if (next === canvas) return
  canvas = next
  resize.setTargets([host, content.value, canvas])
}

function positionTooltip() {
  const point = target.value
  const element = surface.value?.element
  const body = content.value
  if (!point || !host || !element || !body) return
  bindCanvas()
  const frame = elementPositioningFrame(host)
  if (!canvas || !frame) return

  const { x: left, y: top, width: canvasWidth, height: canvasHeight } = clientRectToLocal(frame, canvas.getBoundingClientRect())
  const padding = Number.parseFloat(getComputedStyle(body).paddingLeft) || 0
  const right = canvasWidth - padding
  const bottom = canvasHeight - padding
  if (right <= padding || bottom <= padding) return

  body.style.setProperty('--opus-chart-tooltip-width-limit', `${right - padding}px`)
  body.style.setProperty('--opus-chart-tooltip-height-limit', `${bottom - padding}px`)
  const width = body.offsetWidth
  const height = body.offsetHeight
  if (!width || !height) return
  const anchorX = point.anchor.x * canvasWidth / point.viewport.width
  const anchorY = point.anchor.y * canvasHeight / point.viewport.height
  const entering = !open.value
  const continuing = !entering || Number.parseFloat(getComputedStyle(element).opacity) > 0
  // Point and line marks sit diagonally off the mark so the line leaving it stays visible.
  const nearPoint = !props.shared && (point.datum.markKind === 'line' || point.datum.markKind === 'point')
  let x: number
  let y: number
  let origin: string
  if (nearPoint) {
    const placed = placeChartTooltipNearPoint({ x: anchorX, y: anchorY }, { width, height },
      { left: padding, top: padding, right, bottom, offset: padding * 2 },
      continuing ? { side: placementSide, vertical: placementVertical } : { side: 'right', vertical: 'below' })
    ;({ x, y } = placed)
    placementSide = placed.side
    placementVertical = placed.vertical
    origin = `${placed.side === 'right' ? 'left' : 'right'} ${placed.vertical === 'below' ? 'top' : 'bottom'}`
  } else {
    const scaleX = canvasWidth / point.viewport.width
    const scaleY = canvasHeight / point.viewport.height
    const bounds = point.bounds
    const reach = (point.reach ?? 0) * scaleX
    const mark = bounds
      ? { start: bounds.x * scaleX, end: (bounds.x + bounds.width) * scaleX }
      : { start: anchorX - reach, end: anchorX + reach }
    const placed = placeChartTooltipHorizontally(mark, width,
      { start: padding, end: right, gap: padding * 1.5 }, continuing ? placementSide : 'right')
    x = placed.x
    // The panel rides along the pointer's height within the mark, so it answers every move.
    const pointerY = mode.value === 'pointer' || mode.value === 'touch' ? pointerAt?.y : undefined
    const centerY = pointerY === undefined ? anchorY : bounds
      ? Math.max(bounds.y * scaleY, Math.min(pointerY * scaleY, (bounds.y + bounds.height) * scaleY))
      : pointerY * scaleY
    y = Math.max(padding, Math.min(centerY - height / 2, bottom - height))
    placementSide = placed.side
    origin = `${placed.side === 'right' ? 'left' : 'right'} center`
  }
  if (!canvas.isConnected || canvas.closest('[hidden], [inert]')) {
    closeTooltip()
    return
  }
  active.value = point
  open.value = true
  // Keep the scale pivot steady through an interrupted entrance or exit.
  if (!continuing) transformOrigin = origin
  const next = { x: left + x, y: top + y, width, height }
  if (!continuing || !presented || !isMotionEnabled(host)) {
    stopFollow()
    presented = followTarget = next
    presentGeometry()
    return
  }
  if (followTarget && followTarget.x === next.x && followTarget.y === next.y
    && followTarget.width === next.width && followTarget.height === next.height) return
  followTarget = next
  startFollow()
}

function presentGeometry() {
  if (!presented) return
  geometry.value = {
    translate: `${presented.x}px ${presented.y}px`,
    width: `${presented.width}px`,
    height: `${presented.height}px`,
    transformOrigin,
  }
}

// Glide toward the latest placement: fast across a long distance, slow as it lands.
function startFollow() {
  const view = host?.ownerDocument.defaultView
  if (!view || followFrame !== undefined) return
  followTime = view.performance.now()
  const step = (now: number) => {
    followFrame = undefined
    if (!presented || !followTarget) return
    const { bounds: next, settled } = followChartBounds(presented, followTarget, now - followTime)
    followTime = now
    presented = next
    presentGeometry()
    if (!settled) followFrame = view.requestAnimationFrame(step)
  }
  followFrame = view.requestAnimationFrame(step)
}

function stopFollow() {
  if (followFrame !== undefined) host?.ownerDocument.defaultView?.cancelAnimationFrame(followFrame)
  followFrame = undefined
}

function closeTooltip() {
  if (!open.value) return
  // Fade out where the panel is now rather than finishing the glide.
  stopFollow()
  followTarget = presented
  open.value = false
}

watch(target, next => {
  if (!next) closeTooltip()
})
watch(target, positionTooltip, { flush: 'post' })

// The chart owner keeps the description on the focused root or cursor option as the cursor moves.
watch(() => open.value && focus.value && mode.value === 'focus' ? id : undefined, elementID => {
  props.describe?.(elementID)
}, { immediate: true, flush: 'post' })

onMounted(() => {
  host = surface.value?.element?.parentElement ?? null
  if (!host || !content.value) return
  const currentHost = host
  resize.setTargets([host, content.value])
  bindCanvas()
  listeners = new AbortController()
  const signal = listeners.signal
  const view = host.ownerDocument.defaultView
  adjoining.value = view?.getComputedStyle(host).getPropertyValue('--opus-chart-adjoining-bars').trim() === '1'
  const pointAtCanvas = (event: PointerEvent) => {
    if (!canvas || event.target !== canvas) return
    lastPointerType = event.pointerType
    if (navigating.value || mode.value === 'focus' || event.buttons) return
    const point = projectionPoint(event)
    pointerAt = point
    if (props.shared || columnTargeting.value || props.scope.projection?.diagnostics.aggregateRepresentatives) {
      pointer.value = point
    }
    if (event.pointerType !== 'touch') setMode('pointer')
    // Follow the pointer within the mark, at most once a frame.
    if (open.value && view && pointerFrame === undefined) {
      pointerFrame = view.requestAnimationFrame(() => {
        pointerFrame = undefined
        positionTooltip()
      })
    }
  }
  host.addEventListener('pointermove', pointAtCanvas, { signal })
  host.addEventListener('pointerdown', event => {
    if (event.target !== canvas) return
    lastPointerType = event.pointerType
    if (!navigating.value && event.isPrimary && event.button === 0) consumedPointer = false
  }, { signal })
  host.addEventListener('pointercancel', event => {
    if (event.target !== canvas) return
    if (mode.value === 'pointer') setMode()
  }, { signal })
  host.addEventListener('pointerout', event => {
    if (event.target !== canvas) return
    pointerAt = undefined
    if (mode.value === 'pointer') setMode()
  }, { signal })
  host.addEventListener('click', event => {
    if (event.target !== canvas || navigating.value || (consumedPointer && event.detail !== 0)) return
    const node = currentHost.ownerDocument.activeElement
    const projection = props.scope.projection
    const point = projectionPoint(event)
    const hit = projection && point && hitTestChartProjection(projection, { ...point, maximumHits: 1 })[0]
    const cursor = props.scope.controller?.getSnapshot().state.cursor
    if (isChartFocus(node) && hit?.kind === 'datum' && hit.id === cursor) {
      focus.value = node
      dismissed.value = undefined
      setMode('focus')
    } else if (lastPointerType === 'touch') {
      pointer.value = point
      setMode('touch')
    } else if (node === currentHost && mode.value === 'focus') {
      pointer.value = point
      setMode('pointer')
    }
  }, { signal })
  host.ownerDocument.addEventListener('pointerdown', event => {
    if (mode.value === 'touch' && event.target instanceof Node && !currentHost.contains(event.target)) setMode()
  }, { signal, capture: true })
  host.addEventListener('focusin', event => {
    if (!isChartFocus(event.target)) return
    focus.value = event.target
    if (event.target !== host || !mode.value) setMode('focus')
  }, { signal })
  host.addEventListener('focusout', event => {
    if (!isChartFocus(event.target) || isChartFocus(event.relatedTarget)) return
    focus.value = undefined
    if (mode.value === 'focus') setMode()
  }, { signal })
  // Escape dismisses the tooltip and nothing below it, such as a dialog that holds the chart. A tooltip that the
  // pointer opened takes it wherever the focus is; another one only from inside the chart.
  host.ownerDocument.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing || !open.value || targetKey.value == null) return
    if (mode.value !== 'pointer' && !event.composedPath().includes(currentHost)) return
    dismissed.value = targetKey.value
    event.stopPropagation()
    event.preventDefault()
  }, { signal, capture: true })
})

onUnmounted(() => {
  props.describe?.(undefined)
  resize.disconnect()
  listeners?.abort()
  stopFollow()
  if (pointerFrame !== undefined) host?.ownerDocument.defaultView?.cancelAnimationFrame(pointerFrame)
  pointerFrame = undefined
  if (emphasis) {
    emphasis.inspected.value = undefined
    emphasis.group.value = undefined
    emphasis.band.value = undefined
  }
})
</script>

<template>
  <UIOverlayMotionSurface
    :id="id"
    ref="surface"
    class="opus-chart-tooltip"
    role="tooltip"
    :motion="false"
    :open="open"
    :aria-hidden="!open"
    :data-open="open"
    :data-navigating="hideForNavigation"
    :style="[geometry, styles?.tooltip]"
  >
    <div ref="content" class="opus-chart-tooltip__content">
      <slot v-if="shown" v-bind="shown.datum">
        <strong class="opus-chart-tooltip__title">{{ shown.datum.title }}</strong>
        <div v-for="item in shown.datum.items" :key="item.colorIndex" class="opus-chart-tooltip__value">
          <span class="opus-chart-tooltip__series">
            <span class="opus-chart-legend__swatch"
              :style="{ backgroundColor: chartSwatch(item.colorIndex, styles, item.colorMark, item.colorSeries, item.markKind) }" aria-hidden="true" />
            {{ item.series }}
          </span>
          <strong>{{ item.description }}</strong>
        </div>
        <div v-if="!shown.datum.items && shown.datum.description !== null" class="opus-chart-tooltip__value">
          <span v-if="shown.datum.series" class="opus-chart-tooltip__series">
            <span v-if="shown.datum.colorIndex !== undefined" class="opus-chart-legend__swatch"
              :style="{ backgroundColor: chartSwatch(shown.datum.colorIndex, styles, shown.datum.colorMark, shown.datum.colorSeries, shown.datum.markKind) }" aria-hidden="true" />
            {{ shown.datum.series }}
          </span>
          <strong>{{ shown.datum.description }}</strong>
        </div>
      </slot>
    </div>
  </UIOverlayMotionSurface>
</template>
