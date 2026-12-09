<script lang="ts">
import { h } from "vue";
import type { NuxtApp } from "#app";

interface ExampleTurn {
  activate(): void;
  rendered: Promise<void>;
}

// The server writes overlay content teleported to one target in render order, and the client hydrates it in that order.
// Examples therefore render and hydrate one after another in document order.
// Activating a deferred example also activates the examples before it.
const lastTurns = new WeakMap<NuxtApp, ExampleTurn>();

function takeTurn(app: NuxtApp, deferred?: boolean) {
  const previous = lastTurns.get(app);
  let open = () => {};
  let finish = () => {};
  const ready = deferred ? new Promise<void>(resolve => { open = () => resolve(); }) : undefined;
  const rendered = new Promise<void>(resolve => { finish = () => resolve(); });
  const activate = () => {
    previous?.activate();
    open();
  };
  lastTurns.set(app, { activate, rendered });
  return { ready, previous: previous?.rendered, activate, finish };
}

const PreviewLoadError = () => h("p", { role: "status" }, "미리보기를 불러오지 못했습니다.");
</script>

<script setup lang="ts">
import { defineAsyncComponent, defineComponent, onErrorCaptured, provide, watch, type Component } from "vue";
import type { ExampleRestore } from "~/composables/example-restoration";
import type { ExamplePresentation } from "~/utils/example-source-file";
import { playgroundExampleHeadingKey } from "~/utils/playground-primary-example";
import PlaygroundCatalogExample from "./PlaygroundCatalogExample.vue";

const props = defineProps<{
  example: ExamplePresentation;
  load: () => Promise<Component>;
  framed?: boolean;
  restore?: ExampleRestore;
}>();

const route = useRoute();
const nuxt = useNuxtApp();
const defer = import.meta.client && nuxt.isHydrating && nuxt.payload.serverRendered;
// Client navigation renders without server content, so only the server render and the first hydration take turns.
const turn = import.meta.server || defer ? takeTurn(nuxt, defer) : undefined;
const activate = () => turn?.activate();

// Gate the loader itself so an early Vue update cannot load the preview before it is near the viewport.
const Content = defineAsyncComponent({
  loader: async () => {
    await turn?.ready;
    const loading = props.load().catch(() => PreviewLoadError);
    await turn?.previous;
    const preview = await loading;
    // The loaded preview renders or hydrates in the same synchronous pass as the example and its teleported content.
    // Binding it here leaves this component unchanged, since an update would make Vue skip that hydration.
    return defineComponent({
      name: "PlaygroundDeferredExampleContent",
      setup() {
        // The next example continues after this pass.
        turn?.finish();
        return () => h(PlaygroundCatalogExample, {
          example: props.example,
          preview,
          framed: props.framed,
          restore: props.restore,
        });
      },
    });
  },
  suspensible: !defer,
});

// A failing example must not keep the examples after it from rendering.
onErrorCaptured(() => { turn?.finish(); });

if (defer && turn) watch(() => route.hash === `#${props.example.id}` || route.query.code === props.example.id, requested => {
  if (requested) turn.activate();
}, { immediate: true });

provide(playgroundExampleHeadingKey, props.example.id);
</script>

<template>
  <UIInView class="playground-deferred-example" :disabled="!defer" root-margin="360px 0px" once fallback
    @enter="activate" @focusin="activate">
    <PlaygroundExampleHeading :id="example.id" :title="example.title" :description="example.description" />
    <Content />
  </UIInView>
</template>
