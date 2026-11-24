<script setup lang="ts">
import { UIButton, UIDescriptionList, UIInput, UIRuler, UIToggleButton, UIWorkspace } from "@connextable/ui";
import { Grid2X2, Minus, PanelRight, Plus, Scan } from "@lucide/vue";
import { computed, ref, useId, useTemplateRef, watch } from "vue";

const paper = { width: 148, height: 105 };
const objects = ref([
  { id: "review", name: "검토 도장", x: 22, y: 20, width: 42, height: 24 },
  { id: "approve", name: "승인 도장", x: 88, y: 22, width: 31, height: 31 },
  { id: "received", name: "접수 도장", x: 42, y: 66, width: 60, height: 22 },
]);
const selectedId = ref("review");
const selected = computed(() => objects.value.find(object => object.id === selectedId.value)!);
const showGrid = ref(true);
const showProperties = ref(true);
const zoom = ref(100);
const stage = useTemplateRef<HTMLDivElement>("stage");
const layoutId = useId();
const scale = computed(() => 2.8 * zoom.value / 100);
const majorEvery = computed(() => zoom.value < 55 ? 10 : 5);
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

function editDimension(field: Dimension, text: string) {
  drafts.value[field] = text;
  const value = Number(text);
  const object = selected.value;
  const limits = { width: paper.width - object.x, height: paper.height - object.y, x: paper.width - object.width, y: paper.height - object.height };
  const min = field === "width" || field === "height" ? 1 : 0;
  if (!text.trim() || !Number.isFinite(value) || value < min || value > limits[field]) {
    errors.value[field] = `${min}~${limits[field]} mm 사이로 입력하세요.`;
    return;
  }

  delete errors.value[field];
  object[field] = value;
}

function setZoom(value: number) {
  zoom.value = Math.min(160, Math.max(25, value));
}

function fitPaper() {
  const viewport = stage.value?.parentElement;
  if (!viewport) return;
  const inset = 64;
  const widthScale = (viewport.clientWidth - inset) / (paper.width * 2.8);
  const heightScale = (viewport.clientHeight - inset) / (paper.height * 2.8);
  setZoom(Math.floor(Math.min(widthScale, heightScale, 1) * 100));
}
</script>

<template>
  <UIWorkspace label="도장 제작 시트" tools-label="제작 도구" inspector-label="선택한 도장의 속성" class="workspace-example">
    <template #header>
      <div class="workspace-title">
        <h3>입출고 확인 도장</h3>
        <p>A6 가로 ({{ paper.width }} × {{ paper.height }} mm)</p>
      </div>
      <UIButton :icon="PanelRight" size="sm" variant="outline" :aria-expanded="showProperties"
        :aria-controls="`${layoutId}-inspector`" @click="showProperties = !showProperties">속성</UIButton>
    </template>

    <template #tools>
      <UIToggleButton v-model="showGrid" :icon="Grid2X2" label="격자 표시" size="sm" variant="ghost" />
      <UIButton :icon="Scan" label="용지 맞춤" size="sm" variant="ghost" @click="fitPaper" />
    </template>

    <div ref="stage" class="sheet-stage">
      <div class="sheet-frame" :style="{ '--sheet-width': `${paper.width * scale}px`, '--sheet-height': `${paper.height * scale}px`, '--sheet-grid': `${5 * scale}px` }">
        <UIRuler class="sheet-ruler-x" :end="paper.width" :major-every="majorEvery" label="가로 눈금, 밀리미터" />
        <UIRuler class="sheet-ruler-y" :end="paper.height" :major-every="majorEvery" orientation="vertical" label="세로 눈금, 밀리미터" />
        <div class="sheet" :class="{ 'sheet--grid': showGrid }">
          <button v-for="object in objects" :key="object.id" type="button" class="sheet-object" :data-object="object.id"
            :style="{ left: `${object.x / paper.width * 100}%`, top: `${object.y / paper.height * 100}%`, width: `${object.width / paper.width * 100}%`, height: `${object.height / paper.height * 100}%` }"
            :aria-pressed="object.id === selectedId" :aria-label="object.name" @click="selectedId = object.id">
            {{ object.name.replace(' 도장', '') }}
          </button>
        </div>
      </div>
    </div>

    <template v-if="showProperties" #inspector>
      <section :id="`${layoutId}-inspector`" class="workspace-properties" :aria-labelledby="`${layoutId}-selection`">
        <h4 :id="`${layoutId}-selection`">{{ selected.name }}</h4>
        <UIDescriptionList density="compact" :items="fields">
          <template #value="{ item }">
            <UIInput :id="item.controlId" :model-value="drafts[item.id]" inputmode="decimal" size="sm"
              :aria-invalid="errors[item.id] ? 'true' : undefined"
              :aria-describedby="errors[item.id] ? `${item.controlId}-error` : undefined"
              @update:model-value="value => editDimension(item.id, value)">
              <template #trailing><span class="workspace-unit">mm</span></template>
            </UIInput>
            <p v-if="errors[item.id]" :id="`${item.controlId}-error`" role="status" class="workspace-error">{{ errors[item.id] }}</p>
          </template>
        </UIDescriptionList>
      </section>
    </template>

    <template #status>
      <span>{{ selected.name }} 선택됨</span>
      <div class="workspace-zoom">
        <UIButton :icon="Minus" label="축소" size="sm" variant="ghost" :disabled="zoom <= 25" @click="setZoom(zoom - 10)" />
        <span>{{ zoom }}%</span>
        <UIButton :icon="Plus" label="확대" size="sm" variant="ghost" :disabled="zoom >= 160" @click="setZoom(zoom + 10)" />
      </div>
    </template>
  </UIWorkspace>
</template>

<style scoped>
.workspace-example {
  --ui-workspace-height: 34rem;
  --ui-workspace-inspector-width: min(14rem, 31cqi);

  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
}

.workspace-title h3,
.workspace-title p,
.workspace-properties h4 { margin: 0; }
.workspace-title h3,
.workspace-properties h4 { font-size: var(--ui-font-size-body); }
.workspace-title p,
.workspace-unit { color: var(--ui-color-text-muted); font-size: var(--ui-font-size-caption); }
.workspace-unit { padding-inline-end: var(--ui-space-xs); }
.workspace-error { margin: var(--ui-space-xs) 0 0; color: var(--ui-color-danger); font-size: var(--ui-font-size-caption); }
.workspace-properties h4 { margin-block-end: var(--ui-space-sm); }

.workspace-zoom {
  display: flex;
  align-items: center;
  gap: var(--ui-space-xs);
  font-variant-numeric: tabular-nums;
}

.sheet-stage {
  display: grid;
  box-sizing: border-box;
  inline-size: max-content;
  min-inline-size: 100%;
  min-block-size: 100%;
  place-items: center;
  padding: var(--ui-space-lg);
}

.sheet-frame {
  display: grid;
  grid-template: 1.5rem var(--sheet-height) / 2.1rem var(--sheet-width);
}
.sheet-ruler-x { grid-area: 1 / 2; }
.sheet-ruler-y { grid-area: 2 / 1; }

.sheet {
  position: relative;
  grid-area: 2 / 2;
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
  display: grid;
  box-sizing: border-box;
  place-items: center;
  overflow: clip;
  padding: 0;
  border: 1px solid currentColor;
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface);
  color: var(--ui-color-danger);
  font: 650 var(--ui-font-size-caption)/1.1 var(--ui-font-sans);
  cursor: pointer;
}

.sheet-object[data-object="approve"] { border-radius: 50%; }
.sheet-object[data-object="received"] { color: var(--ui-color-accent); }
.sheet-object[aria-pressed="true"] { outline: 2px solid var(--ui-color-accent); outline-offset: 3px; }
.sheet-object:focus-visible { box-shadow: 0 0 0 4px var(--ui-color-focus); }
</style>
