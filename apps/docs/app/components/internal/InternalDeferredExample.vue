<script lang="ts">
import { h } from 'vue'
import type { NuxtApp } from '#app'

interface ExampleTurn {
  activate(): void
  rendered: Promise<void>
}

// The server writes overlay content teleported to one target in render order, and the client hydrates it in that order.
// Examples therefore render and hydrate one after another in document order.
// Activating a deferred example also activates the examples before it.
const lastTurns = new WeakMap<NuxtApp, ExampleTurn>()

function takeTurn(app: NuxtApp, deferred?: boolean) {
  const previous = lastTurns.get(app)
  let open = () => {}
  let finish = () => {}
  const ready = deferred ? new Promise<void>(resolve => { open = () => resolve() }) : undefined
  const rendered = new Promise<void>(resolve => { finish = () => resolve() })
  const activate = () => {
    previous?.activate()
    open()
  }
  lastTurns.set(app, { activate, rendered })
  return { ready, previous: previous?.rendered, activate, finish }
}

const PreviewLoadError = () => h('p', { role: 'status' }, '미리보기를 불러오지 못했습니다.')
</script>

<script setup lang="ts">
import { defineAsyncComponent, defineComponent, onErrorCaptured, onMounted, provide, watch, type Component } from 'vue'
import type { ExampleRestore } from '~/composables/example-restoration'
import type { ExamplePresentation } from '~/utils/example-source-file'
import { internalExampleHeadingKey } from '~/utils/internal-primary-example'
import InternalCatalogExample from './InternalCatalogExample.vue'

const props = defineProps<{
  example: ExamplePresentation
  load: () => Promise<Component>
  framed?: boolean
  restore?: ExampleRestore
}>()

const route = useRoute()
const nuxt = useNuxtApp()
const defer = import.meta.client && nuxt.isHydrating && nuxt.payload.serverRendered
// Client navigation renders without server content, so only the server render and the first hydration take turns.
const turn = import.meta.server || defer ? takeTurn(nuxt, defer) : undefined
const activate = () => turn?.activate()

// Until the preview hydrates, its prerendered markup has no listeners, so a click there would do nothing. The wrapper holds
// such clicks, cancelling their native action, and repeats them on the next task once the preview hydrates. Vue ignores an
// event dispatched in the same task its listener was attached in. These are plain values: reactive state here would
// change the wrapper before it hydrates.
let previewHydrated = !defer
let heldClicks: { target: Element; event: MouseEvent }[] = []

function holdPreviewClick(event: MouseEvent) {
  if (previewHydrated || !(event.target instanceof Element) || !(event.currentTarget instanceof Element)) return
  // The heading and its description render with the wrapper and are already interactive.
  let child: Element | null = event.target
  while (child && child.parentElement !== event.currentTarget) child = child.parentElement
  if (!child || child.matches('[data-internal-heading], [data-internal-heading] + p')) return
  event.preventDefault()
  event.stopImmediatePropagation()
  heldClicks.push({ target: event.target, event })
  activate()
}

function replayHeldClicks() {
  previewHydrated = true
  const clicks = heldClicks
  heldClicks = []
  if (clicks.length) setTimeout(() => {
    for (const { target, event } of clicks) {
      if (target.isConnected) target.dispatchEvent(new (event.constructor as typeof MouseEvent)(event.type, event))
    }
  })
}

// Gate the loader itself so an early Vue update cannot load the preview before it is near the viewport.
const Content = defineAsyncComponent({
  loader: async () => {
    await turn?.ready
    const loading = props.load().catch(() => PreviewLoadError)
    await turn?.previous
    const preview = await loading
    // The loaded preview renders or hydrates in the same synchronous pass as the example and its teleported content.
    // Binding it here leaves this component unchanged, since an update would make Vue skip that hydration.
    return defineComponent({
      name: 'InternalDeferredExampleContent',
      setup() {
        // The next example continues after this pass.
        turn?.finish()
        // Mounted hooks run once the preview's markup has its listeners.
        onMounted(replayHeldClicks)
        return () => h(InternalCatalogExample, {
          example: props.example,
          preview,
          framed: props.framed,
          restore: props.restore,
        })
      },
    })
  },
  suspensible: !defer,
})

// A failing example must not keep the examples after it from rendering.
onErrorCaptured(() => {
  turn?.finish()
  replayHeldClicks()
})

if (defer && turn) watch(() => route.hash === `#${props.example.id}` || route.query.code === props.example.id, requested => {
  if (requested) turn.activate()
}, { immediate: true })

provide(internalExampleHeadingKey, props.example.id)
</script>

<template>
  <UIInView class="internal-deferred-example" :disabled="!defer" root-margin="360px 0px" once fallback
    @enter="activate" @focusin="activate" @pointerdown.capture="activate" @click.capture="holdPreviewClick">
    <InternalExampleHeading :id="example.id" :title="example.title" :description="example.description" />
    <Content />
  </UIInView>
</template>
