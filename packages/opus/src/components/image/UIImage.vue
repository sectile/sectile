<script setup lang="ts">
import { useImage } from '@sectile/vue/image'
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { resolvePicture, useImageURL } from '../shared/image-url'
import type { ImageErrorDetails, ImageLoadDetails } from './image.contracts'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  /** The address of the picture. Without one, the fallback stands in the frame. */
  src?: string | undefined
  /** What the picture shows, for someone who does not see it. Give an empty text to a picture that only decorates. */
  alt: string
  /** The same picture in other widths or densities. Without it, an application that connects an image service gets them from there. */
  srcset?: string | undefined
  /** How wide the picture is on the page, when that depends on the page, such as `(min-width: 48rem) 50vw, 100vw`. */
  sizes?: string | undefined
  /** The width of the frame in pixels. A container that is narrower makes the frame narrower. */
  width?: number | `${number}` | undefined
  /** The height of the frame in pixels. With a width, it sets the shape of the frame. */
  height?: number | `${number}` | undefined
  /** The shape of the frame, such as `16/9`. Without a width or a height, the frame fills its container. */
  ratio?: number | `${number}/${number}` | undefined
  /** Whether the picture covers the frame, which may cut its edges, or stands in the frame as a whole. */
  fit?: 'cover' | 'contain' | undefined
  crossorigin?: '' | 'anonymous' | 'use-credentials' | undefined
  referrerpolicy?: ReferrerPolicy | undefined
}>()
const emit = defineEmits<{
  load: [details: ImageLoadDetails]
  error: [details: ImageErrorDetails]
}>()
defineSlots<{
  /** Stands in the frame, behind the picture, until the picture is there. */
  loading?(): unknown
  /** Takes the place of a picture that is missing or cannot be shown. It is the alternative text by default. */
  fallback?(): unknown
}>()

const imageURL = useImageURL()
const picture = computed(() => resolvePicture(imageURL, props))
const image = useTemplateRef<HTMLImageElement>('image')
const { snapshot, error, held } = useImage({
  element: image,
  source: () => ({ ...picture.value, sizes: props.sizes, crossOrigin: props.crossorigin, referrerPolicy: props.referrerpolicy }),
})
// A picture that waited for its group fades in. One that was there at once does not.
const waited = shallowRef(false)
const given = computed(() => Boolean(props.src || props.srcset))
/** What the page shows. A picture that waits for its group looks like one that loads. */
const status = computed(() => !given.value || error.value ? 'error' : held.value && snapshot.value ? 'loading' : snapshot.value?.status)

// Told once for each picture: a browser may report one again that was there before the page was hydrated.
let told: string | undefined
watch([snapshot, error], ([state, failure]) => {
  if (state?.held) waited.value = true
  if (!state && !failure) {
    told = undefined
    return
  }
  const result = failure ? 'error' : state?.status
  if (result !== 'ready' && result !== 'error') return
  const src = state?.currentSrc || (props.src ?? '')
  if (told === `${result} ${src}`) return
  told = `${result} ${src}`
  if (result === 'error') emit('error', { src })
  else emit('load', { src, width: state!.naturalWidth, height: state!.naturalHeight })
}, { flush: 'sync' })

const frame = computed(() => {
  const { height } = props, ratio = props.ratio ?? (props.width !== undefined && height !== undefined ? `${props.width}/${height}` : undefined)
  const width = props.width !== undefined ? `${props.width}px` : ratio !== undefined && height !== undefined ? `calc(${height}px * ${ratio})` : undefined
  return {
    class: [width !== undefined && 'opus-image--sized', ratio !== undefined && 'opus-image--shaped'],
    style: {
      '--opus-image-width': width,
      '--opus-image-height': width === undefined && height !== undefined ? `${height}px` : undefined,
      '--opus-image-ratio': ratio,
    },
  }
})

function imageAttrs({ class: _class, style: _style, ...attrs }: Record<string, unknown>) {
  return attrs
}
</script>

<template>
  <span class="opus-image" :class="[frame.class, waited && 'opus-image--waited', $attrs.class]" :style="[frame.style, $attrs.style]" :data-status="status">
    <span v-if="$slots['loading'] && status !== 'error' && (waited || status !== 'ready')" class="opus-image__loading"><slot name="loading" /></span>
    <!-- The address comes last: Safari starts to load it before it knows what is set after it. -->
    <img v-if="given" ref="image" class="opus-image__source" v-bind="imageAttrs($attrs)" :width :height :crossorigin :referrerpolicy :alt
      :data-fit="fit" :data-held="held || undefined" :hidden="status === 'error'" :sizes :srcset="picture.srcset" :src="picture.src" />
    <span v-if="status === 'error'" class="opus-image__fallback"><slot name="fallback">{{ alt }}</slot></span>
  </span>
</template>

<style scoped>
@property --opus-image-width { syntax: "*"; inherits: false; }
@property --opus-image-height { syntax: "*"; inherits: false; }

/* The frame is there before the picture, in the size it was given, so nothing moves when the picture comes. */
.opus-image {
  /* The ground inherits the shape, and a picture in this one does not. Safari gives every ground the shape of the first
     picture where a property that is registered without inheritance is inherited by name. */
  --opus-image-ratio: auto;

  display: inline-grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  block-size: var(--opus-image-height, auto);
  max-inline-size: 100%;
  overflow: hidden;
  border-radius: var(--opus-radius-md);
  vertical-align: middle;
}

/* The ground has the shape. Firefox gives a frame that has it no width in a grid that fits its content. */
.opus-image::before {
  inline-size: 100%;
  background: var(--opus-color-surface-muted);
  aspect-ratio: var(--opus-image-ratio);
  content: "";
}

.opus-image::before,
.opus-image > * { grid-area: 1 / 1 / -1 / -1; }

/* What a picture leaves clear shows the page. */
.opus-image[data-status="ready"]::before { visibility: hidden; }

.opus-image__source {
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}

/* The frame can have the size of the picture. Safari lays it out again for one that comes only while a side is automatic. */
.opus-image:not([data-status="ready"], .opus-image--shaped) > .opus-image__source {
  align-self: stretch;
  block-size: auto;
}

.opus-image--shaped { inline-size: 100%; }

/* The first column asks for the width and shrinks to nothing, so a column of the page does not grow for the frame. */
.opus-image--sized {
  grid-template-columns: minmax(0, var(--opus-image-width)) minmax(0, 1fr);
  inline-size: min(100%, var(--opus-image-width));
}

/* What stands in the frame fills it and asks for no size itself, so the page stays when the picture or the fallback comes. */
.opus-image--sized > *,
.opus-image--shaped > * {
  inline-size: 0;
  min-inline-size: 100%;
}

.opus-image--shaped > * {
  block-size: 0;
  min-block-size: 100%;
}

.opus-image__source[data-fit="contain"] { object-fit: contain; }

/* The images of a group fade in over what stood there before, which goes when they cover it. */
.opus-image--waited > .opus-image__source { transition: opacity var(--opus-motion-standard) var(--opus-ease-out); }
.opus-image--waited[data-status="ready"] > .opus-image__loading { visibility: hidden; }

.opus-image--waited[data-status="ready"]::before,
.opus-image--waited[data-status="ready"] > .opus-image__loading { transition: visibility 0s var(--opus-motion-standard); }

.opus-image > .opus-image__source[data-held] {
  opacity: 0;
  transition: none;
}

/* The markup of a server shows them by itself when no script has come: at once without scripts, and else as late as a group does. */
.opus-image:not([data-status]) > .opus-image__source[data-held] { animation: opus-image-show 0s 3s forwards; }
@keyframes opus-image-show { to { opacity: 1; } }

@media (scripting: none) {
  .opus-image > .opus-image__source[data-held] { opacity: 1; }
}

.opus-image__loading,
.opus-image__fallback {
  display: grid;
  align-content: center;
  justify-items: center;
  color: var(--opus-color-text-muted);
}

.opus-image__fallback { padding: var(--opus-space-md); }

/* The picture of a part of Opus that is the frame itself, with corners and a ground of its own, such as an avatar. */
.opus-image.opus-image--fill {
  inline-size: 100%;
  block-size: 100%;
  border-radius: 0;
}

.opus-image--fill::before { content: none; }

.opus-image--fill > .opus-image__fallback { padding: 0; }

.opus-image--fill > .opus-image__loading,
.opus-image--fill > .opus-image__fallback { color: inherit; }
</style>
