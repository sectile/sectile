<script setup lang="ts">
import {
  DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, requestOpenChange,
  type LayerCloseReason, type PopupOpenChangeRequestDetails,
} from '@sectile/vue/dialog'
import { applyCarouselEvent, createCarouselState, resolveCarouselSwipe, resolveCarouselSwipeEnd } from '@sectile/core/carousel'
import { tryCreateSequence } from '@sectile/core/sequence'
import { ImageGroup } from '@sectile/vue/image'
import { useMediaGesture } from '@sectile/vue/media-gesture'
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch, type CSSProperties } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIButton from '../button/UIButton.vue'
import UIIconButton from '../button/UIIconButton.vue'
import { CloseIcon, DownloadIcon, NextIcon, PreviousIcon } from '../shared/icons'
import { resolvePicture, useImageURL } from '../shared/image-url'
import { useMessages } from '../shared/opus.messages'
import { actionElement } from '../headless/action-source'
import UIScrollArea from '../scroll/UIScrollArea.vue'
import LightboxThumbnail from './LightboxThumbnail.vue'
import type { LightboxItem } from './lightbox.contracts'
import { lightboxMessages } from './lightbox.messages'
import { useLightboxTransition } from './lightbox.motion'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { useOverlayLayoutMotion } from '../overlay/overlay-layout.motion'

const lightboxRecipe = defineRecipe({
  slots: { overlay: { class: 'opus-lightbox__overlay' }, panel: { class: 'opus-lightbox__panel' } },
  variants: { layout: attributeVariants('panel', ['data-layout'], ['fullscreen']) },
})

const {
  items, title, labels, loop = true, thumbnails = true, viewTransition = false, downloadable = false, fullscreen = false,
  showClose = true, closeLabel, closeOnEscape = true, closeOnInteractOutside = true, unmountOnExit = false,
} = defineProps<{
  items: readonly LightboxItem[]
  /** Heading of the viewer, which also names it. */
  title?: string
  labels?: Partial<{
    previous: string
    next: string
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
  showClose?: boolean
  closeLabel?: string
  closeOnEscape?: boolean
  closeOnInteractOutside?: boolean
  unmountOnExit?: boolean
}>()
const emit = defineEmits<{
  /** A request to open or close the viewer, before it is applied; `cancel()` refuses it. */
  openChangeRequest: [details: PopupOpenChangeRequestDetails]
  afterClose: []
}>()
const messages = useMessages('lightbox', lightboxMessages)
const imageURL = useImageURL()
const viewerTitle = computed(() => title ?? messages.value.title)
const open = defineModel<boolean>('open', { default: false })
const index = defineModel<number>('index', { default: 0 })
defineSlots<{
  default?(scope: { items: readonly LightboxItem[]; openAt: typeof openAt }): unknown
  caption?(scope: { item: LightboxItem; index: number; total: number }): unknown
  actions?(scope: { item: LightboxItem; index: number; total: number }): unknown
}>()

const root = useTemplateRef<InstanceType<typeof DialogRoot>>('root')
defineExpose({ requestClose: (reason?: LayerCloseReason) => { root.value?.requestClose(reason) } })
const gallery = useTemplateRef<HTMLElement>('gallery')
const overlay = useTemplateRef<HTMLElement>('overlay')
const panel = useTemplateRef<HTMLElement>('panel')
const closeButton = useTemplateRef<InstanceType<typeof UIIconButton>>('closeButton')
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
// The item on screen stays while the list changes around it. Only another index asks for another item.
const selection = computed<{ requested: number; position: number; id: LightboxItem['id'] | undefined }>(previous => {
  const requested = index.value
  if (previous?.id !== undefined && previous.requested === requested) {
    const position = items.findIndex(item => item.id === previous.id)
    if (position !== -1) return { requested, position, id: previous.id }
  }
  const position = Math.max(0, Math.min(items.length - 1, Number.isFinite(requested) ? Math.trunc(requested) : 0))
  return { requested, position, id: items[position]?.id }
})
const selectedIndex = computed(() => selection.value.position)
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
  const update = applyCarouselEvent(sequence, createCarouselState(sequence, { current: item.id }), offset === 1 ? 'next' : 'previous', { wrap: loop })
  const id = update.ok ? update.value.state.cursor.current : null
  return id === null || id === item.id ? undefined : sequence.indexOf(id) ?? undefined
}
const canGoBack = computed(() => neighbor(-1) !== undefined)
const canGoForward = computed(() => neighbor(1) !== undefined)

// Props change one after another, so the item is looked up only once all of them have.
watch(selection, (next, previous) => {
  if (next.id === previous.id && next.position !== previous.position && next.requested === previous.requested) index.value = next.position
})

watch([mediaKey, displayedOpen], ([key, isOpen], [previousKey, wasOpen]) => {
  // Without an item left the viewer is closed, and a later item does not open it again.
  if (wasOpen && !key) open.value = false
  clearSwipe()
  video.value?.pause()
  if (key !== previousKey) mediaAspectRatio.value = 0
  if (!isOpen && (wasOpen || !key)) {
    photoProjection.value = undefined
    if (!transition.isClosing()) transition.stop(false)
  }
  if (key !== previousKey || isOpen) mediaFailed.value = false
})

watch(viewTransitionsEnabled, enabled => {
  if (enabled) return
  transition.stop()
  photoProjection.value = undefined
}, { flush: 'sync' })

watch([displayedOpen, panel, closeButton], ([isOpen, content, button]) => {
  if (!isOpen || !content || content.contains(content.ownerDocument.activeElement)) return

  // On the first open, the dialog's initial focus target mounts with its content.
  const target = showClose ? actionElement(button) : content
  target?.focus({ preventScroll: true })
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
  if (!image?.complete || !image.naturalWidth) return undefined
  // The thumbnail may show the same picture in another size.
  const shown = image.getAttribute('src'), { sizes } = image, width = image.getAttribute('width') ?? undefined
  return shown === item.src || shown === resolvePicture(imageURL, { src: item.src, sizes, width }).src ? image : undefined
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

  const trigger = event?.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  const inputMethod = event instanceof UIEvent ? event.detail > 0 ? 'pointer' : 'keyboard' : 'programmatic'
  if (!requestOpenChange(details => emit('openChangeRequest', details), true, { inputMethod, event, trigger })) return
  opener.value = trigger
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
// On a page that is zoomed in, one finger moves across the photo.
const pageZoomed = shallowRef(false)
watch([displayedOpen, panel], ([isOpen, content], _previous, onCleanup) => {
  const viewport = isOpen ? content?.ownerDocument.defaultView?.visualViewport : undefined
  if (!viewport) return
  const measure = () => { pageZoomed.value = viewport.scale > 1 }
  measure()
  viewport.addEventListener('resize', measure)
  onCleanup(() => { viewport.removeEventListener('resize', measure) })
}, { flush: 'post' })
const swipeActive = computed(() => displayedOpen.value && current.value?.kind === 'image' && items.length > 1 && !pageZoomed.value)

function swipeInput(start: NonNullable<typeof swipe>) {
  return {
    dx: start.dx, dy: start.dy, extent: start.width, direction: start.rtl ? 'rtl' as const : 'ltr' as const,
    locked: start.horizontal, canPrevious: canMove(-1), canNext: canMove(1),
  }
}

function resetSwipe() {
  swipe = undefined
  visual.value?.removeAttribute('data-dragging')
  visual.value?.style.removeProperty('--opus-lightbox-swipe-x')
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
    surface.style.setProperty('--opus-lightbox-swipe-x', `${next.offset}px`)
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
const dialogHandlers = defineComponentHandlers(DialogRoot, {
  'update:open': onDialogOpenChange,
  openChangeRequest(details) {
    // The viewer already accepted a close while its closing transition runs.
    if (details.open || !transition.isClosing()) emit('openChangeRequest', details)
  },
  afterClose: () => emit('afterClose'),
})
</script>

<template>
  <DialogRoot ref="root" :open="displayedOpen" :label="viewerTitle" :initial-focus="showClose ? closeButton?.$el : panel ?? undefined"
    :close-on-escape="closeOnEscape" :close-on-interact-outside="closeOnInteractOutside" :unmount-on-exit="unmountOnExit"
    v-bind="opener === undefined ? dialogHandlers : { ...dialogHandlers, restoreFocusTarget: opener }">
    <slot :items="items" :open-at="openAt">
      <div ref="gallery" class="opus-lightbox__gallery">
        <ImageGroup>
          <button v-for="(item, position) in items" :key="item.id" type="button" class="opus-lightbox__trigger"
            aria-haspopup="dialog" @click="openAt(position, $event)">
            <!-- The width of a cover follows the page. A browser that cannot measure a lazy image takes a wide picture. -->
            <LightboxThumbnail :item="item" :width="640" sizes="auto, 100vw" class="opus-lightbox__cover" />
            <span class="opus-lightbox__trigger-label">{{ item.label }}</span>
          </button>
        </ImageGroup>
      </div>
    </slot>
    <DialogPortal>
      <DialogOverlay as-child>
        <div ref="overlay" v-bind="styles.overlay" />
      </DialogOverlay>
      <DialogContent as-child>
        <div ref="panel" v-bind="styles.panel" @keydown="onKeydown">
          <header v-if="current && hasOpened" class="opus-lightbox__header">
            <div class="opus-lightbox__heading opus-control-text" data-opus-control-size="sm">
              <DialogTitle>{{ viewerTitle }}</DialogTitle>
              <span v-if="items.length > 1" class="opus-lightbox__counter" aria-hidden="true">
                {{ selectedIndex + 1 }} / {{ items.length }}
              </span>
            </div>
            <div class="opus-lightbox__controls">
              <slot name="actions" :item="current" :index="selectedIndex" :total="items.length" />
              <!-- Round like the arrows, so the viewer's controls share one shape. -->
              <UIIconButton v-if="downloadHref" class="opus-lightbox__action" :href="downloadHref" download
                :icon="DownloadIcon" :label="labels?.download ?? messages.download" variant="ghost" size="sm" shape="circle" />
              <DialogClose v-if="showClose" as-child>
                <UIIconButton ref="closeButton" class="opus-lightbox__action" :icon="CloseIcon" :label="closeLabel ?? messages.close"
                  variant="ghost" size="sm" shape="circle" />
              </DialogClose>
            </div>
          </header>
          <figure v-if="current && hasOpened" class="opus-lightbox__figure">
            <div class="opus-lightbox__figure-content">
              <UIScrollArea v-if="thumbnails && items.length > 1" ref="thumbnailScroll" class="opus-lightbox__strip" :framed="false"
                scrollbar="hidden" :tabindex="-1" fade>
                <div class="opus-lightbox__choices" role="group" :aria-label="labels?.thumbnails ?? messages.thumbnails">
                  <ImageGroup>
                    <button v-for="(item, position) in items" :key="item.id" class="opus-lightbox__choice" type="button"
                      :aria-label="item.label" :aria-current="position === selectedIndex ? 'true' : undefined"
                      :tabindex="position === selectedIndex ? 0 : -1" @click="goTo(position)">
                      <LightboxThumbnail :item="item" :width="72" class="opus-lightbox__choice-preview" />
                    </button>
                  </ImageGroup>
                </div>
              </UIScrollArea>
              <div class="opus-lightbox__stage">
                <div ref="visual" class="opus-lightbox__visual" :data-swipe="current.kind === 'image' && items.length > 1 && !pageZoomed || undefined"
                  :style="mediaAspectRatio ? { '--opus-lightbox-media-ratio': mediaAspectRatio } : undefined"
                  @pointerdown.capture="onPointerDown">
                  <p v-if="mediaFailed || (current.kind === 'video' && !current.sources.length)"
                    class="opus-lightbox__error" role="status">
                    {{ labels?.error ?? messages.error }}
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
                <div v-if="items.length > 1" class="opus-lightbox__navigation">
                  <UIButton class="opus-lightbox__arrow" variant="ghost"
                    :label="labels?.previous ?? messages.previous" :aria-disabled="!canGoBack"
                    :tabindex="canGoBack ? 0 : -1" @click="move(-1)">
                    <template #leading><PreviousIcon class="opus-lightbox__direction" /></template>
                  </UIButton>
                  <UIButton class="opus-lightbox__arrow" variant="ghost"
                    :label="labels?.next ?? messages.next" :aria-disabled="!canGoForward"
                    :tabindex="canGoForward ? 0 : -1" @click="move(1)">
                    <template #leading><NextIcon class="opus-lightbox__direction" /></template>
                  </UIButton>
                </div>
              </div>
            </div>
            <figcaption class="opus-lightbox__caption" aria-live="polite" aria-atomic="true">
              <slot name="caption" :item="current" :index="selectedIndex" :total="items.length">
                <strong>{{ current.label }}</strong>
                <p v-if="current.description">{{ current.description }}</p>
              </slot>
              <span v-if="items.length > 1" class="opus-lightbox__sr-only">{{ selectedIndex + 1 }} / {{ items.length }}</span>
            </figcaption>
          </figure>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.opus-lightbox__gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  gap: var(--opus-space-md);
}

.opus-lightbox__trigger,
.opus-lightbox__choice {
  display: grid;
  min-inline-size: 0;
  padding: 0;
  border-radius: var(--opus-radius-md);
  color: var(--opus-color-text);
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.opus-lightbox__trigger {
  border: 1px solid var(--opus-color-divider);
  background: var(--opus-color-raised);
}

.opus-lightbox__cover {
  block-size: auto;
  aspect-ratio: 4 / 3;
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}

.opus-lightbox__trigger-label {
  padding: var(--opus-space-sm) var(--opus-space-md);
  overflow-wrap: anywhere;
}

@media (hover: hover) {
  .opus-lightbox__trigger:hover:not(:--opus-feedback-suppressed) {
    border-color: var(--opus-color-border-hover);
    background: var(--opus-color-raised-hover);
  }
}

/* The picture reaches the edge and would cover an outline inside it, so the ring lies over the picture. */
:is(.opus-lightbox__trigger, .opus-lightbox__choice):focus-visible {
  position: relative;
  outline: none;

  &::after {
    position: absolute;
    inset: 0;
    border: var(--opus-focus-ring-width) solid var(--opus-color-focus);
    border-radius: inherit;
    pointer-events: none;
    content: "";
  }
}

.opus-lightbox__trigger:focus-visible::after { inset: -1px; }

.opus-lightbox__overlay {
  background: color-mix(in srgb, var(--opus-color-media-overlay) 88%, transparent);
}

.opus-lightbox__panel {
  --opus-lightbox-inset: clamp(1rem, 2vw, 2rem);

  box-sizing: border-box;
  inset: var(--opus-lightbox-inset);
  margin: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: var(--opus-space-md);
  inline-size: auto;
  block-size: calc(100dvh - 2 * var(--opus-lightbox-inset));
  max-block-size: none;
  padding: clamp(0.625rem, 2vw, var(--opus-space-xl));
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-panel-radius);
  background: var(--opus-color-raised);
  color: var(--opus-color-text);
  box-shadow: var(--opus-shadow-elevated);
}

.opus-lightbox__panel[data-layout="fullscreen"] {
  --opus-lightbox-inset: 0px;

  transform: none;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.opus-lightbox__header,
.opus-lightbox__heading,
.opus-lightbox__controls {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.opus-lightbox__header {
  flex-wrap: wrap;
  justify-content: space-between;
}

.opus-lightbox__heading {
  flex-wrap: wrap;
  font-size: inherit;
  overflow-wrap: anywhere;
}

.opus-lightbox__counter,
.opus-lightbox__caption p {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body);
}

.opus-lightbox__counter {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.opus-lightbox__controls {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--opus-space-2xs);
  margin-inline-start: auto;
}

.opus-lightbox__direction {
  scale: var(--opus-direction) 1;
}

.opus-lightbox__figure {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  gap: var(--opus-space-sm);
  min-block-size: 0;
  margin: 0;
}

.opus-lightbox__figure-content {
  display: flex;
  gap: var(--opus-space-md);
  min-block-size: 0;
}

.opus-lightbox__stage,
.opus-lightbox__visual {
  overflow: hidden;
}

.opus-lightbox__stage:has(> .opus-lightbox__visual[data-opus-lightbox-transition="open"]),
.opus-lightbox__visual[data-opus-lightbox-transition="open"] {
  overflow: visible;
}

.opus-lightbox__stage {
  position: relative;
  container-type: size;
  flex: 1 1 0;
  min-inline-size: 0;
  background: var(--opus-lightbox-stage-background, transparent);
}

.opus-lightbox__visual {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
}

.opus-lightbox__visual[data-swipe] {
  touch-action: pan-y pinch-zoom;
}

.opus-lightbox__visual :is(img, video) {
  max-inline-size: 100%;
  max-block-size: 100%;
  border-radius: var(--opus-radius-sm);
  object-fit: contain;
}

.opus-lightbox__visual img {
  position: absolute;
  inset: 0;
  inline-size: min(100%, calc(100cqb * var(--opus-lightbox-media-ratio)));
  margin: auto;
}

.opus-lightbox__visual img[data-projected] {
  inset: auto;
  max-inline-size: none;
  max-block-size: none;
  margin: 0;
  object-fit: cover;
}

.opus-lightbox__visual[data-swipe] img {
  translate: var(--opus-lightbox-swipe-x, 0px) 0;
  transition: translate var(--opus-motion-fast) var(--opus-ease-out);
}

.opus-lightbox__visual[data-dragging] img {
  transition: none;
}

.opus-lightbox__visual video {
  display: block;
  inline-size: min(100%, calc(100cqb * var(--opus-lightbox-media-ratio, 16 / 9)));
  aspect-ratio: var(--opus-lightbox-media-ratio, 16 / 9);
}

.opus-lightbox__navigation {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-inline: var(--opus-space-md);
  pointer-events: none;
}

.opus-lightbox__navigation .opus-lightbox__arrow {
  border-color: var(--opus-color-divider);
  background-color: var(--opus-color-surface-floating);
  pointer-events: auto;
}

@media (hover: hover) {
  .opus-lightbox__navigation .opus-lightbox__arrow:hover:not(:disabled, [aria-disabled="true"]) {
    background-color: var(--opus-color-surface-hover);
  }
}

.opus-lightbox__navigation .opus-lightbox__arrow:active:not([aria-disabled="true"]) {
  background-color: var(--opus-color-surface-active);
}

.opus-lightbox__arrow[aria-disabled="true"] {
  opacity: 0.5;
  cursor: var(--opus-input-state-cursor, not-allowed);
}

.opus-lightbox__error {
  margin: var(--opus-space-md);
  text-align: center;
}

.opus-lightbox__caption {
  max-block-size: 5rem;
  overflow: auto;
  overflow-wrap: anywhere;
}

.opus-lightbox__caption p {
  margin: 0;
}

.opus-lightbox__caption strong {
  font-weight: var(--opus-font-weight-semibold);
}

.opus-lightbox__strip {
  --opus-scroll-area-overscroll: contain;
  --opus-scroll-fade-size: var(--opus-space-md);

  flex: none;
  align-self: center;
  max-block-size: 100%;
}

.opus-lightbox__choices {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--opus-space-sm);
  padding: var(--opus-space-xs);
}

.opus-lightbox__choice {
  flex: 0 0 3.375rem;
  inline-size: 4.5rem;
  scroll-margin-block: var(--opus-scroll-fade-size);
  border: 0;
  background: transparent;
}

.opus-lightbox__choice:not([aria-current="true"]) > .opus-lightbox__choice-preview {
  opacity: 0.55;
}

.opus-lightbox__sr-only {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@media (max-height: 27rem) {
  .opus-lightbox__panel {
    grid-template-rows: auto minmax(13rem, 1fr);
    overflow: auto;
    overscroll-behavior: contain;
  }
}

@media (max-width: 47.999rem), (max-height: 32rem) and (pointer: coarse) {
  .opus-lightbox__panel[data-part="content"] {
    --opus-lightbox-inset: 0px;
    --opus-lightbox-edge-left: max(var(--opus-space-md), env(safe-area-inset-left));
    --opus-lightbox-edge-right: max(var(--opus-space-md), env(safe-area-inset-right));

    grid-template-rows: auto minmax(0, 1fr);
    gap: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    overflow: hidden;
    box-shadow: none;
    transform: none;
  }

  .opus-lightbox__header {
    padding: max(var(--opus-space-xs), env(safe-area-inset-top)) var(--opus-lightbox-edge-right)
      var(--opus-space-xs) var(--opus-lightbox-edge-left);
  }

  .opus-lightbox__action {
    min-inline-size: var(--opus-control-height-md);
    min-block-size: var(--opus-control-height-md);
  }

  .opus-lightbox__figure {
    gap: 0;
  }

  .opus-lightbox__visual video {
    max-inline-size: calc(100% - env(safe-area-inset-left) - env(safe-area-inset-right));
  }

  .opus-lightbox__caption {
    box-sizing: border-box;
    max-block-size: min(7rem, 25dvh);
    padding: var(--opus-space-sm) var(--opus-lightbox-edge-right)
      max(var(--opus-space-sm), env(safe-area-inset-bottom)) var(--opus-lightbox-edge-left);
  }

  .opus-lightbox__navigation {
    padding-right: max(var(--opus-space-sm), env(safe-area-inset-right));
    padding-left: max(var(--opus-space-sm), env(safe-area-inset-left));
  }

  .opus-lightbox__strip {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .opus-lightbox__visual[data-swipe] img {
    translate: none;
    transition: none;
  }
}
</style>
