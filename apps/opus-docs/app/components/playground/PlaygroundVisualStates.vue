<script lang="ts">
import { visualExampleStyles, visualStyleScopes } from "~/utils/playground-visual-states";

const scopedAttribute = /data-v-[\da-f]{8}/g;
let stylesheet: Promise<{ sheet: CSSStyleSheet; scopes: Set<string> }> | undefined;

function getStylesheet() {
  return stylesheet ??= import("virtual:playground-interaction-styles").then(({ default: css }) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return { sheet, scopes: new Set(css.match(scopedAttribute)) };
  });
}

function getExampleStyles(root: Element, libraryScopes: Set<string>) {
  const scopes = visualStyleScopes(root);
  for (const scope of libraryScopes) scopes.delete(scope);
  const css = visualExampleStyles(root.ownerDocument, scopes);
  if (!css) return [];
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  return [sheet];
}
</script>

<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from "vue";
import PlaygroundStaticVisualStates from "./PlaygroundStaticVisualStates.vue";
import {
  fillCard, findVisualStateSpecimen, markVisualInteraction, roomyControl,
  visualStateKey, visualStateStylesheet, visualVariants,
  type VisualStateSnapshot, type VisualStateSpecimen, type VisualVariant,
} from "~/utils/playground-visual-states";

const { source } = defineProps<{ source: HTMLElement | null }>();
const nuxtApp = useNuxtApp();
const key = visualStateKey(useRoute().path);
const routeData = nuxtApp.isHydrating ? nuxtApp.payload.data : nuxtApp.static.data;
// Null records an omitted section. Only a missing payload needs browser detection.
const snapshot = routeData[key] as VisualStateSnapshot | null | undefined;
const stylesheetURL = visualStateStylesheet(useRuntimeConfig().app.baseURL);
if (snapshot !== null) {
  useHead({ link: [{ key: "playground-visual-states-css", rel: "preload", as: "style", href: stylesheetURL }] });
}

const board = useTemplateRef<HTMLElement>("board");
const requested = shallowRef(false);
const styles = shallowRef<Awaited<ReturnType<typeof getStylesheet>>>();
const specimen = shallowRef<VisualStateSpecimen>();
const equivalentStates = shallowRef(new Map<VisualVariant, VisualVariant>());

const displayedVariants = computed(() => {
  const cards = new Map<VisualVariant, string[]>();
  if (!specimen.value) return [];
  for (const variant of visualVariants) {
    if (!specimen.value.states.includes(variant.key)) continue;
    const key = equivalentStates.value.get(variant.key) ?? variant.key;
    const labels = cards.get(key) ?? [];
    labels.push(variant.label);
    cards.set(key, labels);
  }
  return Array.from(cards, ([key, labels]) => ({ key, labels }));
});
const showsSection = computed(() => specimen.value?.keyboardScroll || displayedVariants.value.length > 1);

function copySpecimen(root: Element, target: Element | undefined, state: VisualVariant) {
  const clone = root.cloneNode(true) as Element;
  const originalNodes = [root, ...root.querySelectorAll("*")];
  const clonedNodes = [clone, ...clone.querySelectorAll("*")];
  const marker = target && clonedNodes[originalNodes.indexOf(target)];
  if (marker) markVisualInteraction(marker, clone, state);
  for (const [index, original] of originalNodes.entries()) {
    if (original instanceof HTMLCanvasElement && original.width && original.height) {
      const bitmap = clonedNodes[index] as HTMLCanvasElement;
      bitmap.getContext("2d")?.drawImage(original, 0, 0);
      const stage = bitmap.closest<HTMLElement>(".ui-chart-plot__stage");
      if (stage) {
        stage.style.blockSize = "auto";
        stage.style.aspectRatio = `${original.width} / ${original.height}`;
      }
    }
  }
  return clone;
}

const paintProperties = [
  "backgroundColor", "backgroundImage", "boxShadow", "color", "opacity", "filter",
  "transform", "translate", "rotate", "scale", "fontWeight", "fontSize", "textDecorationLine",
  "textDecorationColor", "fill", "stroke", "strokeWidth", "clipPath",
] as const;
const borderSides = ["top", "right", "bottom", "left"] as const;

function paintStyle(style: CSSStyleDeclaration) {
  return [
    ...paintProperties.map(property => style[property]),
    ...borderSides.map(side => style.getPropertyValue(`border-${side}-style`) === "none"
      ? "" : style.getPropertyValue(`border-${side}`)),
    style.outlineStyle === "none" ? "" : `${style.outline} ${style.outlineOffset}`,
  ];
}

function appearance(root: Element) {
  const frame = root.getBoundingClientRect();
  return JSON.stringify([root, ...root.querySelectorAll("*")].flatMap((element, index) => {
    const style = getComputedStyle(element);
    if (style.visibility !== "visible" || style.opacity === "0" || !element.getClientRects().length) return [];
    const { x, y, width, height } = element.getBoundingClientRect();
    const geometry = [x - frame.x, y - frame.y, width, height].map(Math.round);
    const generated = ["::before", "::after"].map(pseudo => getComputedStyle(element, pseudo));
    return [[index, geometry, paintStyle(style), ...generated.map(pseudo =>
      pseudo.content === "none" || pseudo.content === "normal" ? "" : [pseudo.content, paintStyle(pseudo)],
    )]];
  }));
}

function loadStates() {
  requested.value = true;
}

watch(() => requested.value ? source : null, (element, _, onCleanup) => {
  if (!element) return;
  let frame = 0;
  const observer = new MutationObserver(schedule);
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const match = findVisualStateSpecimen(element!, true);
      if (!match) return;
      specimen.value = match;
      observer.disconnect();
      if (!match.keyboardScroll) void getStylesheet().then(value => { styles.value = value; });
    });
  }
  observer.observe(element, { childList: true, subtree: true });
  schedule();
  onCleanup(() => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  });
}, { immediate: true, flush: "post" });

watch([board, specimen], ([container, sample], _, onCleanup) => {
  if (!container || !sample) return;
  const updateWidth = () => {
    container.style.setProperty("--sample-width", `${Math.ceil(sample.root.getBoundingClientRect().width)}px`);
  };
  const observer = new ResizeObserver(updateWidth);
  observer.observe(sample.root);
  updateWidth();
  onCleanup(() => observer.disconnect());
}, { flush: "post" });

watch([board, styles, specimen], ([container, library, sample]) => {
  if (!container || !library || !sample) return;
  const sheets = [library.sheet, ...getExampleStyles(sample.root, library.scopes)];
  const clones = new Map<VisualVariant, Element>();
  for (const host of container.querySelectorAll<HTMLElement>("[data-interaction]")) {
    const state = host.dataset.interaction as VisualVariant;
    const target = state === "hover" || state === "active" ? sample.pointer ?? sample.target : sample.target;
    const clone = copySpecimen(sample.root, target, state);
    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    root.adoptedStyleSheets = sheets;
    root.replaceChildren(clone);
    clones.set(state, clone);
  }
  const measured = new Map<string, VisualVariant>();
  const same = new Map<VisualVariant, VisualVariant>();
  if (clones.size > 1) {
    for (const [state, clone] of clones) {
      const signature = appearance(clone);
      const representative = measured.get(signature);
      if (representative) same.set(state, representative);
      else measured.set(signature, state);
    }
  }
  equivalentStates.value = same;
}, { flush: "post" });
</script>

<template>
  <PlaygroundStaticVisualStates v-if="snapshot" :snapshot :stylesheet="stylesheetURL" />
  <UIInView v-else-if="snapshot === undefined && (!requested || showsSection)" as="section" class="playground-visual-states"
    :aria-labelledby="showsSection ? 'visual-states' : undefined" data-visual-states="pending"
    :aria-busy="!specimen?.keyboardScroll && !styles" once fallback root-margin="360px 0px" @enter="loadStates">
    <h3 v-if="showsSection" id="visual-states" data-playground-heading tabindex="-1">{{ specimen?.keyboardScroll ? "키보드 스크롤" : "인터랙션 스타일" }}</h3>
    <p v-if="specimen?.keyboardScroll"><kbd>Tab</kbd>으로 위 예제의 스크롤 영역에 들어간 뒤 <kbd>방향키</kbd>로 내용을 탐색할 수 있습니다.</p>
    <div v-else-if="showsSection" ref="board" class="playground-visual-states__grid" :data-roomy="specimen?.root.matches(roomyControl) || undefined"
      :data-count="displayedVariants.length">
      <figure v-for="variant in displayedVariants" :key="variant.key" class="playground-visual-states__card">
        <div class="playground-visual-states__sample" :data-interaction="variant.key"
          :data-fill="specimen?.root.matches(fillCard) || undefined" inert aria-hidden="true" />
        <figcaption><span v-for="label in variant.labels" :key="label">{{ label }}</span></figcaption>
      </figure>
    </div>
  </UIInView>
</template>

<style>
.playground-visual-states {
  min-inline-size: 0;
}

.playground-visual-states h3 {
  margin: 0 0 var(--ui-space-md);
  font-size: var(--playground-example-title-size);
  font-weight: 680;
  letter-spacing: var(--playground-section-title-tracking);
}

.playground-visual-states__grid {
  --sample-padding: var(--ui-space-md);
  --card-width: calc(var(--sample-width, 0px) + 2 * (var(--sample-padding) + var(--ui-frame-border-width)));

  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(17rem, 40%, var(--card-width))), 1fr));
  grid-auto-rows: 1fr;
  gap: var(--ui-space-sm);
}

.playground-visual-states__grid:where([data-roomy], [data-count="1"]) {
  grid-template-columns: minmax(0, 1fr);
}

.playground-visual-states__card {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  min-inline-size: 0;
  margin: 0;
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-md);
  background: var(--playground-demo-surface);
}

.playground-visual-states__sample {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  place-items: center;
  box-sizing: border-box;
  min-block-size: 5.5rem;
  padding: var(--sample-padding);
  overflow: hidden;
}

.playground-visual-states figcaption {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--ui-space-xs);
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border-end-start-radius: inherit;
  border-end-end-radius: inherit;
  background: var(--playground-document-surface);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  text-align: center;
}

.playground-visual-states p {
  margin: var(--ui-space-sm) 0 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}
</style>
