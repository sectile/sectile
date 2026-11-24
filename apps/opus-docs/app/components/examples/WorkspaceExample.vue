<script setup lang="ts">
import { UIButton, UIInput, UIRuler, UIToggleButton } from "@connextable/ui";
import { Grid2X2, Minus, PanelRight, Plus, Scan } from "@lucide/vue";
import { computed, ref, useId, useTemplateRef, watch } from "vue";
import WireframePlaceholder from "./WireframePlaceholder.vue";
import WorkspaceLayout from "./compositions/WorkspaceLayout.vue";

withDefaults(defineProps<{ label?: string }>(), { label: "작업 캔버스" });

const canvas = { width: 420, height: 300 };
const objects = ref([
  { id: "block", name: "블록 1", x: 60, y: 54, width: 120, height: 68 },
  { id: "circle", name: "블록 2", x: 250, y: 62, width: 88, height: 88 },
  { id: "bar", name: "블록 3", x: 118, y: 184, width: 172, height: 62 },
]);
const selectedId = ref("block");
const selected = computed(() => objects.value.find(object => object.id === selectedId.value)!);
const showGrid = ref(true);
const showProperties = ref(true);
const zoom = ref(100);
const stage = useTemplateRef<HTMLDivElement>("stage");
const sheetArea = useTemplateRef<HTMLDivElement>("sheetArea");
const areaSize = ref({ width: 0, height: 0 });
const layoutId = useId();
const scale = computed(() => zoom.value / 100);
const rulerStep = 10;
const majorEvery = computed(() => zoom.value < 55 ? 10 : 5);
const horizontalRuler = computed(() => rulerSpan(areaSize.value.width, canvas.width));
const verticalRuler = computed(() => rulerSpan(areaSize.value.height, canvas.height));
const dimensions = [
  { id: "width", label: "가로" }, { id: "height", label: "세로" },
  { id: "x", label: "X" }, { id: "y", label: "Y" },
] as const;
type Dimension = typeof dimensions[number]["id"];
const fields = dimensions.map(item => ({ ...item, controlId: `${layoutId}-${item.id}` }));
const drafts = ref<Record<Dimension, string>>({ width: "", height: "", x: "", y: "" });
const errors = ref<Partial<Record<Dimension, string>>>({});

watch(selected, (object) => {
  drafts.value = { width: String(object.width), height: String(object.height), x: String(object.x), y: String(object.y) };
  errors.value = {};
}, { immediate: true });

watch(sheetArea, (area, _, onCleanup) => {
  if (!area) return;
  const measure = () => {
    const { width, height } = area.getBoundingClientRect();
    areaSize.value = { width, height };
  };
  const observer = new ResizeObserver(measure);
  measure();
  observer.observe(area, { box: "border-box" });
  onCleanup(() => observer.disconnect());
}, { flush: "post" });

function rulerSpan(areaPixels: number, canvasUnits: number) {
  const marginUnits = Math.max(0, (areaPixels / scale.value - canvasUnits) / 2);
  const majorInterval = rulerStep * majorEvery.value;
  const start = -Math.ceil(marginUnits / majorInterval) * majorInterval;
  const end = canvasUnits + marginUnits;

  return {
    start,
    end,
    style: {
      "--ruler-offset": `${start * scale.value}px`,
      "--ruler-length": `${(end - start) * scale.value}px`,
    },
  };
}

function editDimension(field: Dimension, text: string) {
  drafts.value[field] = text;
  const value = Number(text);
  const object = selected.value;
  const limits = { width: canvas.width - object.x, height: canvas.height - object.y, x: canvas.width - object.width, y: canvas.height - object.height };
  const min = field === "width" || field === "height" ? 1 : 0;
  if (!text.trim() || !Number.isFinite(value) || value < min || value > limits[field]) {
    errors.value[field] = `${min}~${limits[field]} px 사이로 입력하세요.`;
    return;
  }

  delete errors.value[field];
  object[field] = value;
}

function setZoom(value: number) {
  zoom.value = Math.min(160, Math.max(25, value));
}

function fitCanvas() {
  const viewport = stage.value?.parentElement;
  const area = sheetArea.value;
  if (!viewport || !area) return;
  const padding = getComputedStyle(area);
  const width = viewport.clientWidth - area.offsetLeft - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight);
  const height = viewport.clientHeight - area.offsetTop - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom);
  const widthScale = width / canvas.width;
  const heightScale = height / canvas.height;
  setZoom(Math.floor(Math.min(widthScale, heightScale, 1) * 100));
}
</script>

<template>
  <WorkspaceLayout :label="label" :properties="showProperties ? fields : undefined" :inspector-id="`${layoutId}-inspector`"
    :class="['workspace-example', { 'workspace-example--properties': showProperties }]">
    <template #header>
      <div class="workspace-title">
        <slot name="navigation" />
        <WireframePlaceholder class="workspace-title__line" />
      </div>
      <UIButton :icon="PanelRight" label="속성 패널" size="sm" variant="outline" :aria-expanded="showProperties"
        :aria-controls="showProperties ? `${layoutId}-inspector` : undefined" @click="showProperties = !showProperties" />
    </template>

    <template #tools>
      <UIToggleButton v-model="showGrid" :icon="Grid2X2" label="격자 표시" size="sm" variant="ghost" />
      <UIButton :icon="Scan" label="캔버스 맞춤" size="sm" variant="ghost" @click="fitCanvas" />
    </template>

    <div ref="stage" class="sheet-stage" dir="ltr"
      :style="{ '--sheet-width': `${canvas.width * scale}px`, '--sheet-height': `${canvas.height * scale}px`, '--sheet-grid': `${rulerStep * scale}px` }">
      <div class="sheet-ruler-corner" aria-hidden="true" />
      <div class="sheet-ruler-rail sheet-ruler-rail--top">
        <UIRuler class="sheet-ruler-x" :style="horizontalRuler.style" :start="horizontalRuler.start" :end="horizontalRuler.end"
          :step="rulerStep" :major-every="majorEvery" label="가로 눈금, 픽셀" />
      </div>
      <div class="sheet-ruler-rail sheet-ruler-rail--left">
        <UIRuler class="sheet-ruler-y" :style="verticalRuler.style" :start="verticalRuler.start" :end="verticalRuler.end"
          :step="rulerStep" :major-every="majorEvery" orientation="vertical" label="세로 눈금, 픽셀" />
      </div>
      <div ref="sheetArea" class="sheet-area">
        <div class="sheet" :class="{ 'sheet--grid': showGrid }">
          <button v-for="object in objects" :key="object.id" type="button" class="sheet-object" :data-object="object.id"
            :style="{ left: `${object.x / canvas.width * 100}%`, top: `${object.y / canvas.height * 100}%`, width: `${object.width / canvas.width * 100}%`, height: `${object.height / canvas.height * 100}%` }"
            :aria-pressed="object.id === selectedId" :aria-label="object.name" @click="selectedId = object.id" />
        </div>
      </div>
    </div>

    <template #property="{ item }">
      <UIInput :id="item.controlId" :model-value="drafts[item.id]" inputmode="decimal" size="sm"
        :aria-invalid="errors[item.id] ? 'true' : undefined"
        :aria-describedby="errors[item.id] ? `${item.controlId}-error` : undefined"
        @update:model-value="value => editDimension(item.id, value)" />
      <p v-if="errors[item.id]" :id="`${item.controlId}-error`" role="status" class="workspace-error">{{ errors[item.id] }}</p>
    </template>

    <template #status>
      <WireframePlaceholder class="workspace-status-line" />
      <div class="workspace-zoom">
        <UIButton :icon="Minus" label="축소" size="sm" variant="ghost" :disabled="zoom <= 25" @click="setZoom(zoom - 10)" />
        <span>{{ zoom }}%</span>
        <UIButton :icon="Plus" label="확대" size="sm" variant="ghost" :disabled="zoom >= 160" @click="setZoom(zoom + 10)" />
      </div>
    </template>
  </WorkspaceLayout>
</template>

<style scoped>
.workspace-example {
  --ui-workspace-height: var(--wireframe-workspace-height, 34rem);
  --ui-workspace-inspector-width: min(14rem, 31cqi);
  --ui-workspace-mobile-stage-height: 20rem;

  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
}

.workspace-title { display: flex; align-items: center; gap: var(--ui-space-sm); }
.workspace-title__line { --wireframe-inline-size: 7rem; --wireframe-line-height: 0.625rem; }
.workspace-status-line { --wireframe-inline-size: 4rem; }
.workspace-error { margin: var(--ui-space-xs) 0 0; color: var(--ui-color-danger); font-size: var(--ui-font-size-caption); }

.workspace-example--properties :deep(dt label) { position: absolute; clip-path: inset(50%); white-space: nowrap; }
.workspace-example--properties :deep(dt::before) {
  display: block;
  inline-size: min(100%, 1.75rem);
  block-size: 0.375rem;
  border-radius: var(--ui-radius-full);
  background: var(--ui-color-divider);
  content: "";
}

.workspace-zoom {
  display: flex;
  align-items: center;
  gap: var(--ui-space-xs);
  font-variant-numeric: tabular-nums;
}

.sheet-stage {
  --sheet-ruler-width: 2.25rem;
  --sheet-ruler-height: 1.5rem;

  position: relative;
  display: grid;
  grid-template: var(--sheet-ruler-height) 1fr / var(--sheet-ruler-width) 1fr;
  inline-size: max-content;
  min-inline-size: 100%;
  min-block-size: 100%;
}

.sheet-ruler-corner,
.sheet-ruler-rail {
  position: sticky;
  display: grid;
  background: var(--ui-color-surface);
}

.sheet-ruler-corner {
  z-index: 2;
  grid-area: 1 / 1;
  inset-block-start: 0;
  inset-inline-start: 0;
  place-items: center;
  box-shadow: inset -1px -1px var(--ui-color-divider);
}

.sheet-ruler-rail {
  z-index: 1;
  overflow: clip;
}

.sheet-ruler-rail--top {
  grid-area: 1 / 2;
  inset-block-start: 0;
  box-shadow: inset 0 -1px var(--ui-color-divider);
}

.sheet-ruler-rail--left {
  grid-area: 2 / 1;
  inset-inline-start: 0;
  box-shadow: inset -1px 0 var(--ui-color-divider);
}

.sheet-ruler-rail > .sheet-ruler-x {
  position: absolute;
  inset-block-end: 0;
  inset-inline-start: calc((100% - var(--sheet-width)) / 2 + var(--ruler-offset));
  inline-size: var(--ruler-length);
}

.sheet-ruler-rail > .sheet-ruler-y {
  position: absolute;
  inset-block-start: calc((100% - var(--sheet-height)) / 2 + var(--ruler-offset));
  inset-inline: 0;
  block-size: var(--ruler-length);
}

.sheet-area {
  display: grid;
  grid-area: 2 / 2;
  place-items: center;
  padding: var(--ui-space-lg);
}

.sheet {
  position: relative;
  inline-size: var(--sheet-width);
  block-size: var(--sheet-height);
  background: var(--ui-color-surface);
  outline: 1px solid var(--ui-color-divider);
  box-shadow: var(--ui-shadow-elevated);
}

.sheet--grid {
  background-image: linear-gradient(to right, var(--ui-color-divider) 1px, transparent 1px),
    linear-gradient(to bottom, var(--ui-color-divider) 1px, transparent 1px);
  background-size: var(--sheet-grid) var(--sheet-grid);
}

.sheet-object {
  position: absolute;
  box-sizing: border-box;
  padding: 0;
  border: 1px solid var(--ui-color-border-strong);
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface-muted);
  cursor: pointer;
}

.sheet-object[data-object="circle"] { border-radius: var(--ui-radius-full); }
.sheet-object[aria-pressed="true"] { outline: 2px solid var(--ui-color-accent); outline-offset: 3px; }
.sheet-object:focus-visible { box-shadow: 0 0 0 4px var(--ui-color-focus); }
</style>
