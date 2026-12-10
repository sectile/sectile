<script setup lang="ts">
import {
  DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle,
} from '@sectile/vue/dialog'
import { applyCarouselEvent, createCarouselState, resolveCarouselSwipe, resolveCarouselSwipeEnd } from '@sectile/core/carousel'
import { tryCreateSequence } from '@sectile/core/sequence'
import { useMediaGesture } from '@sectile/vue/media-gesture'
import { ChevronLeft, ChevronRight, Download, X } from '@lucide/vue'
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch, type CSSProperties } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIButton from '../button/UIButton.vue'
import { useLabelLanguage } from '../shared/control-labels'
import { actionElement } from '../headless/action-source'
import UIScrollArea from '../scroll/UIScrollArea.vue'
import LightboxThumbnail from './LightboxThumbnail.vue'
import type { LightboxItem } from './lightbox.contracts'
import { useLightboxTransition } from './lightbox.motion'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { useOverlayLayoutMotion } from '../overlay/overlay-layout.motion'

const lightboxRecipe = defineRecipe({
  slots: { overlay: { class: 'ui-lightbox__overlay' }, panel: { class: 'ui-lightbox__panel' } },
  variants: { layout: attributeVariants('panel', ['data-layout'], ['fullscreen']) },
})

const {
  items, label, labels, loop = true, thumbnails = true,
  viewTransition = false, downloadable = false, fullscreen = false, closeOnInteractOutside = true, unmountOnExit = false,
} = defineProps<{
  items: readonly LightboxItem[]
  label?: string
  labels?: Partial<{
    previous: string
    next: string
    close: string
    thumbnails: string
    error: string
    download: string
  }>
  loop?: boolean
  thumbnails?: boolean
  /** Use View Transitions for media zooming and navigation. */
  viewTransition?: boolean
  /** Show a download action for the current media when a download URL is available. */
  downloadable?: boolean
  /** Fill the browser viewport with the viewer. */
  fullscreen?: boolean
  closeOnInteractOutside?: boolean
  unmountOnExit?: boolean
}>()
const language = useLabelLanguage()
const defaults = {
  ko: {
    title: '미디어 보기', previous: '이전 미디어', next: '다음 미디어', close: '닫기',
    thumbnails: '미디어 썸네일', error: '미디어를 불러오지 못했습니다.', download: '현재 미디어 다운로드',
  },
  en: {
    title: 'Media viewer', previous: 'Previous media', next: 'Next media', close: 'Close',
    thumbnails: 'Media thumbnails', error: 'Could not load the media.', download: 'Download current media',
  },
}
const defaultLabels = computed(() => defaults[language.value])
const viewerLabel = computed(() => label ?? defaultLabels.value.title)
const open = defineModel<boolean>('open', { default: false })
const index = defineModel<number>('index', { default: 0 })
defineSlots<{
  default?(scope: { items: readonly LightboxItem[]; openAt: typeof openAt }): unknown
  caption?(scope: { item: LightboxItem; index: number; total: number }): unknown
  actions?(scope: { item: LightboxItem; index: number; total: number }): unknown
}>()

const gallery = useTemplateRef<HTMLElement>('gallery')
const overlay = useTemplateRef<HTMLElement>('overlay')
const panel = useTemplateRef<HTMLElement>('panel')
const closeButton = useTemplateRef<InstanceType<typeof UIButton>>('closeButton')
const visual = useTemplateRef<HTMLElement>('visual')
const photo = useTemplateRef<HTMLImageElement>('photo')
const video = useTemplateRef<HTMLVideoElement>('video')
const thumbnailScroll = useTemplateRef<InstanceType<typeof UIScrollArea>>('thumbnailScroll')
const opener = shallowRef<HTMLElement>()
const mediaFailed = ref(false)
const mediaAspectRatio = ref(0)
const photoProjection = shallowRef<CSSProperties>()
const viewTransitionsEnabled = () => viewTransition
const transition = useLightboxTransition(viewTransitionsEnabled)
const selectedIndex = computed(() =>
  Math.max(0, Math.min(items.length - 1, Number.isFinite(index.value) ? Math.trunc(index.value) : 0)),
)
const current = computed(() => items[selectedIndex.value])
const displayedOpen = computed(() => open.value && Boolean(current.value))
const hasOpened = computed(previous => displayedOpen.value || previous === true)
const styles = computed(() => lightboxRecipe({ layout: fullscreen ? 'fullscreen' : undefined }))
const downloadHref = computed(() => {
  const item = current.value
  const owner = panel.value?.ownerDocument
  if (!downloadable || !item || !owner) return

  const attachment = item.downloadSrc?.trim()
  const source = attachment || (item.kind === 'image' ? item.src : item.sources[0]?.src)
  if (!source?.trim()) return
  try {
    const url = new URL(source, owner.baseURI)
    if (url.protocol === 'blob:' || url.protocol === 'data:') return url.href
    // Cross-origin downloads require an attachment response from the supplied URL.
    if ((url.protocol === 'https:' || url.protocol === 'http:') && (attachment || url.origin === owner.location.origin)) {
      return url.href
    }
  } catch {
    return
  }
  return undefined
})
const layoutMotion = useOverlayLayoutMotion(() => panel.value, () => visual.value, {
  open: () => displayedOpen.value,
  continuous: () => transition.isRunning() || visual.value?.hasAttribute('data-dragging') === true,
})
const mediaKey = computed(() => {
  const item = current.value
  if (!item) return undefined
  return JSON.stringify([item.id, item.kind, item.kind === 'image' ? item.src : item.sources])
})
// Items are keyed by id, so the ids already form the carousel's slide sequence.
const slides = computed(() => {
  const sequence = tryCreateSequence(items.map(item => item.id))
  return sequence.ok ? sequence.value : undefined
})
function neighbor(offset: -1 | 1): number | undefined {
  const sequence = slides.value, item = current.value
  if (!sequence || !item) return undefined
  const update = applyCarouselEvent(sequence, createCarouselState(sequence, item.id), offset === 1 ? 'next' : 'previous', { wrap: loop })
  const id = update.ok ? update.value.state.cursor.current : null
  return id === null || id === item.id ? undefined : sequence.indexOf(id) ?? undefined
}
const canGoBack = computed(() => neighbor(-1) !== undefined)
const canGoForward = computed(() => neighbor(1) !== undefined)

watch([mediaKey, displayedOpen], ([key, isOpen], [previousKey, wasOpen]) => {
  clearSwipe()
  video.value?.pause()
  if (key !== previousKey) mediaAspectRatio.value = 0
  if (!isOpen && (wasOpen || !key)) {
    photoProjection.value = undefined
    if (!transition.isClosing()) transition.stop(false)
  }
  if (key !== previousKey || isOpen) mediaFailed.value = false
}, { flush: 'sync' })

watch(viewTransitionsEnabled, enabled => {
  if (enabled) return
  transition.stop()
  photoProjection.value = undefined
}, { flush: 'sync' })

watch([displayedOpen, panel, closeButton], ([isOpen, content, button]) => {
  if (!isOpen || !content || content.contains(content.ownerDocument.activeElement)) return

  // On the first open, the dialog's initial focus target mounts with its content.
  actionElement(button)?.focus({ preventScroll: true })
}, { flush: 'post' })

watch([() => thumbnailScroll.value, selectedIndex, displayedOpen, () => thumbnailScroll.value?.state.height], ([scroll, , isOpen]) => {
  const viewport = scroll?.element
  if (!scroll || !isOpen || !viewport?.clientHeight) return
  const selected = viewport.querySelector<HTMLButtonElement>('[aria-current="true"]')
  if (!selected) return

  const { y, height } = scroll.refresh()
  const inset = Number.parseFloat(getComputedStyle(selected).scrollMarginBlockStart) || 0
  const start = selected.offsetTop - inset
  const end = selected.offsetTop + selected.offsetHeight + inset
  if (start < y) scroll.scrollTo({ top: start, behavior: 'instant' })
  else if (end > y + height) scroll.scrollTo({ top: end - height, behavior: 'instant' })

  if (viewport.contains(viewport.ownerDocument.activeElement)) selected.focus({ preventScroll: true })
}, { flush: 'post' })

function photoThumbnail(element: Element | null | undefined, item: LightboxItem) {
  if (item.kind !== 'image') return
  const image = element?.querySelector('img')
  if (image?.getAttribute('src') === item.src && image.complete && image.naturalWidth) return image
  return undefined
}

function updateMediaAspectRatio() {
  const width = video.value?.videoWidth ?? photo.value?.naturalWidth
  const height = video.value?.videoHeight ?? photo.value?.naturalHeight
  if (width && height) mediaAspectRatio.value = width / height
}

function openAt(position: number, event?: Event) {
  if (!Number.isInteger(position) || !items[position]) return
  transition.stop()
  if (displayedOpen.value) {
    goTo(position)
    return
  }

  opener.value = event?.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  const origin = photoThumbnail(opener.value, items[position])
  const bounds = origin && transition.canStart(origin.ownerDocument, origin)
    ? origin.getBoundingClientRect()
    : undefined
  const pending: CSSProperties | undefined = bounds?.width && bounds.height ? { visibility: 'hidden' } : undefined
  index.value = position
  photoProjection.value = pending
  open.value = true
  if (bounds && pending) void zoomFromThumbnail(bounds, pending)
}

async function zoomFromThumbnail(bounds: DOMRect, pending: CSSProperties) {
  await nextTick()
  if (photoProjection.value !== pending) return
  const image = photo.value
  const scope = visual.value
  if (!image || !scope) {
    photoProjection.value = undefined
    return
  }

  // Start the displayed photo at the thumbnail's position within the media stage.
  const stage = scope.getBoundingClientRect()
  const projection = {
    left: `${bounds.left - stage.left}px`,
    top: `${bounds.top - stage.top}px`,
    width: `${bounds.width}px`,
    height: `${bounds.height}px`,
  }
  photoProjection.value = projection
  await nextTick()
  if (photoProjection.value !== projection) return

  transition.start('open', () => { photoProjection.value = undefined }, { media: image }, async () => {
    await image.decode().catch(() => undefined)
    if (image !== photo.value || !image.naturalWidth) return {}
    updateMediaAspectRatio()
    await nextTick()
    return { media: image }
  }, scope)
}

function goTo(position: number, direction?: 'next' | 'previous') {
  transition.stop()
  const from = selectedIndex.value
  if (!items[position] || position === from) return
  const select = () => {
    clearSwipe()
    photoProjection.value = undefined
    index.value = position
  }
  if (visual.value) {
    transition.start(direction ?? (position > from ? 'next' : 'previous'), select,
      { media: visual.value }, () => ({ media: visual.value }), visual.value)
  } else {
    select()
  }
}

function move(offset: -1 | 1) {
  transition.stop()
  const position = neighbor(offset)
  if (position === undefined) {
    clearSwipe()
    return
  }
  goTo(position, offset === 1 ? 'next' : 'previous')
}

function onDialogOpenChange(value: boolean) {
  if (value) {
    open.value = true
    return
  }
  if (transition.isClosing()) return
  transition.stop(false)
  photoProjection.value = undefined
  clearSwipe()
  const hide = () => { open.value = false }
  const item = current.value
  if (!item || !panel.value || !transition.canStart(panel.value.ownerDocument)) {
    hide()
    return
  }

  const thumbnail = photoThumbnail(gallery.value?.children[selectedIndex.value], item)
    ?? photoThumbnail(opener.value, item)
  const bounds = thumbnail?.getBoundingClientRect()
  const destination = bounds && bounds.bottom > 0 && bounds.top < (thumbnail?.ownerDocument.documentElement.clientHeight ?? 0)
    ? thumbnail
    : undefined
  transition.start('close', hide, {
    media: destination ? photo.value : null,
    panel: panel.value,
    overlay: overlay.value,
  }, () => (destination === undefined ? {} : { media: destination }))
}

function onKeydown(event: KeyboardEvent) {
  const path = event.composedPath()
  if (items.length < 2 || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey
    || path.some(node => node instanceof Element
      && node.matches('video, input, textarea, select, [contenteditable], [role="slider"]'))) return

  const thumbnailViewport = thumbnailScroll.value?.element
  if (thumbnailViewport && path.includes(thumbnailViewport) && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    event.preventDefault()
    move(event.key === 'ArrowDown' ? 1 : -1)
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    const rtl = event.currentTarget instanceof Element && getComputedStyle(event.currentTarget).direction === 'rtl'
    move((event.key === 'ArrowRight') !== rtl ? 1 : -1)
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    goTo(event.key === 'Home' ? 0 : items.length - 1)
  }
}

function canMove(offset: -1 | 1) {
  return offset === -1 ? canGoBack.value : canGoForward.value
}

let swipe: { x: number; y: number; dx: number; dy: number; width: number; rtl: boolean; horizontal: boolean } | undefined
let admitsTouch = false
const swipeActive = computed(() => displayedOpen.value && current.value?.kind === 'image' && items.length > 1)

function swipeInput(start: NonNullable<typeof swipe>) {
  return {
    dx: start.dx, dy: start.dy, extent: start.width, direction: start.rtl ? 'rtl' as const : 'ltr' as const,
    locked: start.horizontal, canPrevious: canMove(-1), canNext: canMove(1),
  }
}

function resetSwipe() {
  swipe = undefined
  visual.value?.removeAttribute('data-dragging')
  visual.value?.style.removeProperty('--ui-lightbox-swipe-x')
}

const gesture = useMediaGesture({
  element: visual,
  active: swipeActive,
  dragThreshold: 10,
  admitPointer: ({ pointerType, protectedOrigin }) => admitsTouch && pointerType === 'touch' && !protectedOrigin,
  onStart: ({ point }) => {
    const surface = visual.value
    if (!surface) return false
    resetSwipe()
    swipe = { x: point.x, y: point.y, dx: 0, dy: 0, width: surface.clientWidth,
      rtl: getComputedStyle(surface).direction === 'rtl', horizontal: false }
    return true
  },
  onMove: input => {
    const start = swipe
    const surface = visual.value
    if (!start || !surface || input.kind !== 'drag') return
    start.dx = input.after.x - start.x
    start.dy = input.after.y - start.y
    const next = resolveCarouselSwipe(swipeInput(start))
    if (next.phase === 'rejected') {
      clearSwipe()
      return
    }
    if (next.phase === 'pending') return
    if (!start.horizontal) {
      start.horizontal = true
      surface.setAttribute('data-dragging', '')
      layoutMotion.snap()
    }
    surface.style.setProperty('--ui-lightbox-swipe-x', `${next.offset}px`)
  },
  onEnd: reason => {
    const start = swipe
    if (!start) return
    swipe = undefined
    const event = reason === 'complete' ? resolveCarouselSwipeEnd(swipeInput(start)) : null
    if (!event) {
      resetSwipe()
      return
    }
    // Preserve the dragged position until the outgoing View Transition snapshot.
    move(event === 'next' ? 1 : -1)
  },
})

function clearSwipe() {
  resetSwipe()
  gesture.cancel()
}

function onPointerDown(event: PointerEvent) {
  admitsTouch = event.pointerType === 'touch' && event.isPrimary
  if (event.pointerType === 'touch' && !event.isPrimary) clearSwipe()
}
const dialogHandlers = defineComponentHandlers(DialogRoot, { 'update:open': onDialogOpenChange })
</script>

<template>
  <DialogRoot :open="displayedOpen" :label="viewerLabel" :initial-focus="closeButton?.$el"
    :close-on-interact-outside="closeOnInteractOutside" :unmount-on-exit="unmountOnExit"
    v-bind="opener === undefined ? dialogHandlers : { ...dialogHandlers, restoreFocusTarget: opener }">
    <slot :items="items" :open-at="openAt">
      <div ref="gallery" class="ui-lightbox__gallery">
        <button v-for="(item, position) in items" :key="item.id" type="button" class="ui-lightbox__trigger"
          aria-haspopup="dialog" @click="openAt(position, $event)">
          <LightboxThumbnail :item="item" class="ui-lightbox__cover" />
          <span class="ui-lightbox__trigger-label">{{ item.label }}</span>
        </button>
      </div>
    </slot>
    <DialogPortal>
      <DialogOverlay as-child>
        <div ref="overlay" v-bind="styles.overlay" />
      </DialogOverlay>
      <DialogContent as-child>
        <div ref="panel" v-bind="styles.panel" @keydown="onKeydown">
          <header v-if="current && hasOpened" class="ui-lightbox__header">
            <div class="ui-lightbox__heading ui-control-text" data-ui-control-size="sm">
              <DialogTitle>{{ viewerLabel }}</DialogTitle>
              <span v-if="items.length > 1" class="ui-lightbox__counter" aria-hidden="true">
                {{ selectedIndex + 1 }} / {{ items.length }}
              </span>
            </div>
            <div class="ui-lightbox__controls">
              <slot name="actions" :item="current" :index="selectedIndex" :total="items.length" />
              <UIButton v-if="downloadHref" class="ui-lightbox__action" :href="downloadHref" download
                :icon="Download" :label="labels?.download ?? defaultLabels.download" variant="ghost" size="sm" />
              <DialogClose as-child>
                <UIButton ref="closeButton" class="ui-lightbox__action" :icon="X" :label="labels?.close ?? defaultLabels.close"
                  variant="ghost" size="sm" />
              </DialogClose>
            </div>
          </header>
          <figure v-if="current && hasOpened" class="ui-lightbox__figure">
            <div class="ui-lightbox__figure-content">
              <UIScrollArea v-if="thumbnails && items.length > 1" ref="thumbnailScroll" class="ui-lightbox__strip"
                scrollbar="hidden" :tabindex="-1" fade>
                <div class="ui-lightbox__choices" role="group" :aria-label="labels?.thumbnails ?? defaultLabels.thumbnails">
                  <button v-for="(item, position) in items" :key="item.id" class="ui-lightbox__choice" type="button"
                    :aria-label="item.label" :aria-current="position === selectedIndex ? 'true' : undefined"
                    :tabindex="position === selectedIndex ? 0 : -1" @click="goTo(position)">
                    <LightboxThumbnail :item="item" class="ui-lightbox__choice-preview" />
                  </button>
                </div>
              </UIScrollArea>
              <div class="ui-lightbox__stage">
                <div ref="visual" class="ui-lightbox__visual" :data-swipe="current.kind === 'image' && items.length > 1 || undefined"
                  :style="mediaAspectRatio ? { '--ui-lightbox-media-ratio': mediaAspectRatio } : undefined"
                  @pointerdown.capture="onPointerDown">
                  <p v-if="mediaFailed || (current.kind === 'video' && !current.sources.length)"
                    class="ui-lightbox__error" role="status">
                    {{ labels?.error ?? defaultLabels.error }}
                  </p>
                  <img v-else-if="current.kind === 'image'" :key="mediaKey" ref="photo" :src="current.src"
                    :alt="current.alt" :style="photoProjection" :data-projected="photoProjection ? '' : undefined"
                    draggable="false" @load="updateMediaAspectRatio" @error="mediaFailed = true" />
                  <video v-else :key="mediaKey" ref="video" :aria-label="current.label" :poster="current.poster"
                    :muted="current.muted" :loop="current.loop" :crossorigin="current.crossorigin"
                    controls playsinline preload="metadata" @loadedmetadata="updateMediaAspectRatio"
                    @resize="updateMediaAspectRatio" @error="mediaFailed = true">
                    <source v-for="(source, position) in current.sources" :key="source.src" :src="source.src" :type="source.type"
                      @error="position === current.sources.length - 1 && (mediaFailed = true)" />
                    <track v-for="track in current.tracks" :key="track.src" :src="track.src" :srclang="track.srclang"
                      :label="track.label" :kind="track.kind ?? 'captions'" :default="track.default" />
                  </video>
                </div>
                <div v-if="items.length > 1" class="ui-lightbox__navigation">
                  <UIButton class="ui-lightbox__arrow" variant="ghost"
                    :label="labels?.previous ?? defaultLabels.previous" :aria-disabled="!canGoBack"
                    :tabindex="canGoBack ? 0 : -1" @click="move(-1)">
                    <template #leading><ChevronLeft class="ui-lightbox__direction" /></template>
                  </UIButton>
                  <UIButton class="ui-lightbox__arrow" variant="ghost"
                    :label="labels?.next ?? defaultLabels.next" :aria-disabled="!canGoForward"
                    :tabindex="canGoForward ? 0 : -1" @click="move(1)">
                    <template #leading><ChevronRight class="ui-lightbox__direction" /></template>
                  </UIButton>
                </div>
              </div>
            </div>
            <figcaption class="ui-lightbox__caption" aria-live="polite" aria-atomic="true">
              <slot name="caption" :item="current" :index="selectedIndex" :total="items.length">
                <strong>{{ current.label }}</strong>
                <p v-if="current.description">{{ current.description }}</p>
              </slot>
              <span v-if="items.length > 1" class="ui-lightbox__sr-only">{{ selectedIndex + 1 }} / {{ items.length }}</span>
            </figcaption>
          </figure>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.ui-lightbox__gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  gap: var(--ui-space-md);
}

.ui-lightbox__trigger,
.ui-lightbox__choice {
  display: grid;
  min-inline-size: 0;
  padding: 0;
  border-radius: var(--ui-control-radius);
  color: var(--ui-color-text);
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.ui-lightbox__trigger {
  border: 1px solid var(--ui-color-border);
  background: var(--ui-color-surface);
}

.ui-lightbox__cover {
  block-size: auto;
  aspect-ratio: 4 / 3;
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}

.ui-lightbox__trigger-label {
  padding: var(--ui-space-sm) var(--ui-space-md);
  overflow-wrap: anywhere;
}

@media (hover: hover) {
  .ui-lightbox__trigger:hover:not(:--ui-feedback-suppressed) {
    border-color: var(--ui-color-border-hover);
    background: var(--ui-color-surface-hover);
  }
}

:is(.ui-lightbox__trigger, .ui-lightbox__choice):focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: 2px;
}

.ui-lightbox__overlay {
  background: rgb(9 17 22 / 72%);
}

.ui-lightbox__panel {
  --ui-lightbox-inset: clamp(1rem, 2vw, 2rem);

  box-sizing: border-box;
  inset: var(--ui-lightbox-inset);
  translate: none;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: var(--ui-space-md);
  inline-size: auto;
  block-size: calc(100dvh - 2 * var(--ui-lightbox-inset));
  max-block-size: none;
  padding: clamp(0.625rem, 2vw, var(--ui-space-xl));
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-panel-radius);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
  box-shadow: var(--ui-shadow-elevated);
}

.ui-lightbox__panel[data-layout="fullscreen"] {
  --ui-lightbox-inset: 0px;

  transform: none;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.ui-lightbox__header,
.ui-lightbox__heading,
.ui-lightbox__controls {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
}

.ui-lightbox__header {
  flex-wrap: wrap;
  justify-content: space-between;
}

.ui-lightbox__heading {
  flex-wrap: wrap;
  font-size: inherit;
  overflow-wrap: anywhere;
}

.ui-lightbox__counter,
.ui-lightbox__caption p {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.ui-lightbox__counter {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.ui-lightbox__controls {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--ui-space-2xs);
  margin-inline-start: auto;
}

.ui-lightbox__direction:dir(rtl) {
  scale: -1 1;
}

.ui-lightbox__figure {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  gap: var(--ui-space-sm);
  min-block-size: 0;
  margin: 0;
}

.ui-lightbox__figure-content {
  display: flex;
  gap: var(--ui-space-md);
  min-block-size: 0;
}

.ui-lightbox__stage,
.ui-lightbox__visual {
  overflow: hidden;
}

.ui-lightbox__stage:has(> .ui-lightbox__visual[data-ui-lightbox-transition="open"]),
.ui-lightbox__visual[data-ui-lightbox-transition="open"] {
  overflow: visible;
}

.ui-lightbox__stage {
  position: relative;
  container-type: size;
  flex: 1 1 0;
  min-inline-size: 0;
  background: var(--ui-lightbox-stage-background, transparent);
}

.ui-lightbox__visual {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
}

.ui-lightbox__visual[data-swipe] {
  touch-action: pan-y pinch-zoom;
}

.ui-lightbox__visual :is(img, video) {
  max-inline-size: 100%;
  max-block-size: 100%;
  border-radius: var(--ui-radius-sm);
  object-fit: contain;
}

.ui-lightbox__visual img {
  position: absolute;
  inset: 0;
  inline-size: min(100%, calc(100cqb * var(--ui-lightbox-media-ratio)));
  margin: auto;
}

.ui-lightbox__visual img[data-projected] {
  inset: auto;
  max-inline-size: none;
  max-block-size: none;
  margin: 0;
  object-fit: cover;
}

.ui-lightbox__visual[data-swipe] img {
  translate: var(--ui-lightbox-swipe-x, 0px) 0;
  transition: translate var(--ui-motion-fast) var(--ui-ease-out);
}

.ui-lightbox__visual[data-dragging] img {
  transition: none;
}

.ui-lightbox__visual video {
  display: block;
  inline-size: min(100%, calc(100cqb * var(--ui-lightbox-media-ratio, 16 / 9)));
  aspect-ratio: var(--ui-lightbox-media-ratio, 16 / 9);
}

.ui-lightbox__navigation {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-inline: var(--ui-space-md);
  pointer-events: none;
}

.ui-lightbox__navigation .ui-lightbox__arrow {
  border-color: var(--ui-color-divider);
  background-color: color-mix(in srgb, var(--ui-color-surface) 88%, transparent);
  pointer-events: auto;
}

@media (hover: hover) {
  .ui-lightbox__navigation .ui-lightbox__arrow:hover:not(:disabled, [aria-disabled="true"]) {
    background-color: var(--ui-color-surface-hover);
  }
}

.ui-lightbox__navigation .ui-lightbox__arrow:active:not([aria-disabled="true"]) {
  background-color: var(--ui-color-surface-active);
}

.ui-lightbox__arrow[aria-disabled="true"] {
  opacity: 0.5;
  cursor: var(--ui-input-state-cursor, not-allowed);
}

.ui-lightbox__error {
  margin: var(--ui-space-md);
  text-align: center;
}

.ui-lightbox__caption {
  max-block-size: 5rem;
  overflow: auto;
  overflow-wrap: anywhere;
}

.ui-lightbox__caption p {
  margin: 0;
}

.ui-lightbox__strip {
  --ui-scroll-area-max-height: none;
  --ui-scroll-area-border: 0;
  --ui-scroll-area-radius: 0;
  --ui-scroll-area-background: transparent;
  --ui-scroll-area-overscroll: contain;
  --ui-scroll-fade-size: var(--ui-space-md);

  flex: none;
  align-self: center;
  max-block-size: 100%;
}

.ui-lightbox__choices {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-xs);
}

.ui-lightbox__choice {
  flex: 0 0 3.375rem;
  inline-size: 4.5rem;
  scroll-margin-block: var(--ui-scroll-fade-size);
  border: 0;
  background: transparent;
}

.ui-lightbox__choice:not([aria-current="true"]) > .ui-lightbox__choice-preview {
  opacity: 0.55;
}

.ui-lightbox__sr-only {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@media (max-height: 27rem) {
  .ui-lightbox__panel {
    grid-template-rows: auto minmax(13rem, 1fr);
    overflow: auto;
    overscroll-behavior: contain;
  }
}

@media (max-width: 47.999rem), (max-height: 32rem) and (pointer: coarse) {
  .ui-lightbox__panel[data-part="content"] {
    --ui-lightbox-inset: 0px;
    --ui-lightbox-edge-left: max(var(--ui-space-md), env(safe-area-inset-left));
    --ui-lightbox-edge-right: max(var(--ui-space-md), env(safe-area-inset-right));

    grid-template-rows: auto minmax(0, 1fr);
    gap: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    overflow: hidden;
    box-shadow: none;
    transform: none;
  }

  .ui-lightbox__header {
    padding: max(var(--ui-space-xs), env(safe-area-inset-top)) var(--ui-lightbox-edge-right)
      var(--ui-space-xs) var(--ui-lightbox-edge-left);
  }

  .ui-lightbox__action {
    min-inline-size: 2.75rem;
    min-block-size: 2.75rem;
  }

  .ui-lightbox__figure {
    gap: 0;
  }

  .ui-lightbox__visual video {
    max-inline-size: calc(100% - env(safe-area-inset-left) - env(safe-area-inset-right));
  }

  .ui-lightbox__caption {
    box-sizing: border-box;
    max-block-size: min(7rem, 25dvh);
    padding: var(--ui-space-sm) var(--ui-lightbox-edge-right)
      max(var(--ui-space-sm), env(safe-area-inset-bottom)) var(--ui-lightbox-edge-left);
  }

  .ui-lightbox__navigation {
    padding-right: max(var(--ui-space-sm), env(safe-area-inset-right));
    padding-left: max(var(--ui-space-sm), env(safe-area-inset-left));
  }

  .ui-lightbox__strip {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-lightbox__visual[data-swipe] img {
    translate: none;
    transition: none;
  }
}
</style>
