<script setup lang="ts">
import {
  defineComponentHandlers,
  StatusBar as UIStatusBar,
  StatusBarButton as UIStatusBarButton,
  StatusBarText as UIStatusBarText,
  StatusBarToggle as UIStatusBarToggle,
  WorkspaceHeader as UIWorkspaceHeader,
  WorkspaceInspector as UIWorkspaceInspector,
  WorkspaceStage as UIWorkspaceStage,
  WorkspaceToolRail as UIWorkspaceToolRail,
} from "@connextable/ui";
import { Eye, Frame, Hand, Minus, MousePointer2, Plus, Redo2, Ruler, SlidersHorizontal, Undo2 } from "@lucide/vue";
import { computed, ref, useTemplateRef, watch } from "vue";
import WorkspaceCanvas from "../examples/compositions/WorkspaceCanvas.vue";
import type { PosterContent, PosterElement } from "./poster-studio-data";
import StudioArtwork from "./StudioArtwork.vue";
import StudioProperties from "./StudioProperties.vue";

const artworkHandlers = defineComponentHandlers(StudioArtwork, { onSelect: selectElement });
const propertyHandlers = defineComponentHandlers(StudioProperties, {
  onText: editText,
  onPalette: editPalette,
  onCommit: commitEdit,
});

type View = { x: number; y: number; zoom: number };
const formats = {
  print: { id: "print", label: "A4 포스터", width: 210, height: 297, unit: "mm", unitLabel: "밀리미터", pixelsPerUnit: 1.5, step: 5 },
  social: { id: "social", label: "소셜 홍보", width: 1080, height: 1080, unit: "px", unitLabel: "픽셀", pixelsPerUnit: 0.34, step: 25 },
} as const;

function createDesign(format: keyof typeof formats, content: PosterContent) {
  return {
    ...formats[format], content,
    view: null as View | null,
    selectedElement: null as PosterElement | null,
    undo: [] as PosterContent[],
    redo: [] as PosterContent[],
  };
}

const designs = ref([
  createDesign("print", { title: "밤의 정원", subtitle: "피아노와 현악기를 위한 겨울 실내 공연", palette: "midnight" }),
  createDesign("social", { title: "밤의 정원", subtitle: "12월 12일, 모루 아트홀에서 만나요.", palette: "apricot" }),
]);
const tabItems = designs.value.map(({ id, label }) => ({ value: id, label }));
const selected = ref("print");
const toolItems = ["select", "pan", "fit"];
const tool = ref<"select" | "pan">("select");
const showRulers = ref(true);
const active = computed(() => designs.value.find(item => item.id === selected.value) ?? designs.value[0]!);
const zoom = computed(() => active.value.view?.zoom ?? 100);
const zoomLimits = { min: 20, max: 180 };
const canvasView = useTemplateRef<InstanceType<typeof WorkspaceCanvas>>("canvasView");
let editing: PosterElement | null = null;

function commitEdit() {
  editing = null;
}

watch(selected, commitEdit, { flush: "sync" });

function selectElement(element: PosterElement | null) {
  commitEdit();
  active.value.selectedElement = element;
}

function editText(element: PosterElement, value: string) {
  const design = active.value;
  if (design.content[element] === value) return;
  if (editing !== element) design.undo.push(design.content);
  editing = element;
  design.redo.length = 0;
  design.content = { ...design.content, [element]: value };
}

function editPalette(palette: PosterContent["palette"]) {
  const design = active.value;
  if (design.content.palette === palette) return;
  commitEdit();
  design.undo.push(design.content);
  design.redo.length = 0;
  design.content = { ...design.content, palette };
}

function moveHistory(from: "undo" | "redo", to: "undo" | "redo") {
  commitEdit();
  const design = active.value;
  const content = design[from].pop();
  if (!content) return;
  design[to].push(design.content);
  design.content = content;
}

</script>

<template>
  <main class="poster-studio" aria-label="포스터 스튜디오">
    <UIWorkspace label="포스터 캔버스" inspector-label="시안 속성">
      <template #header>
        <UIWorkspaceHeader title="밤의 정원 공연">
          <template #trailing>
            <div class="studio-history" role="group" aria-label="편집 이력">
              <UIButton :icon="Undo2" label="실행 취소" title="실행 취소" size="sm" variant="ghost"
                :disabled="!active.undo.length" @click="moveHistory('undo', 'redo')" />
              <UIButton :icon="Redo2" label="다시 실행" title="다시 실행" size="sm" variant="ghost"
                :disabled="!active.redo.length" @click="moveHistory('redo', 'undo')" />
            </div>
            <div class="studio-mobile-properties">
              <UISheet title="시안 속성" :description="active.label" swipe-to-dismiss>
                <template #trigger><UIButton :icon="SlidersHorizontal" variant="outline" size="sm">속성 편집</UIButton></template>
                <template #body>
                  <StudioProperties :content="active.content" :selected="active.selectedElement"
                    v-bind="propertyHandlers" />
                </template>
              </UISheet>
            </div>
            <UIDialog :title="`${active.label} 미리보기`">
              <template #trigger><UIButton :icon="Eye" size="sm">미리보기</UIButton></template>
              <template #body>
                <div class="studio-preview" :style="{ aspectRatio: `${active.width} / ${active.height}` }">
                  <StudioArtwork :content="active.content" />
                </div>
              </template>
            </UIDialog>
          </template>
        </UIWorkspaceHeader>
      </template>

      <template #tools>
        <UIWorkspaceToolRail label="캔버스 도구" :items="toolItems">
          <UIToolbarItem value="select" :icon="MousePointer2" label="선택 도구" title="선택 도구" :pressed="tool === 'select'" @click="tool = 'select'" />
          <UIToolbarItem value="pan" :icon="Hand" label="이동 도구" title="이동 도구" :pressed="tool === 'pan'" @click="tool = 'pan'" />
          <UIToolbarSeparator />
          <UIToolbarItem value="fit" :icon="Frame" label="캔버스 맞춤" title="캔버스 맞춤" @click="canvasView?.fit()" />
        </UIWorkspaceToolRail>
      </template>

      <UIWorkspaceStage>
        <UITabs v-model="selected" class="studio-tabs" variant="document" :items="tabItems" label="작업 시안">
          <template #panel="{ item }">
            <WorkspaceCanvas v-if="item.value === active.id" ref="canvasView" :canvas="active" :zoom-limits="zoomLimits"
              :hide-rulers="!showRulers" v-model:view="active.view" :data-pan-tool="tool === 'pan' || undefined" @keydown.esc="selectElement(null)">
              <StudioArtwork :content="active.content" :selectable="tool === 'select'" :selected="active.selectedElement"
                v-bind="artworkHandlers" />
            </WorkspaceCanvas>
          </template>
        </UITabs>
      </UIWorkspaceStage>

      <template #inspector>
        <UIWorkspaceInspector title="시안 속성">
          <StudioProperties :content="active.content" :selected="active.selectedElement"
            v-bind="propertyHandlers" />
        </UIWorkspaceInspector>
      </template>

      <template #status>
        <UIStatusBar>
          <template #leading>
            <UIStatusBarText label="캔버스 크기" :text="`${active.width} × ${active.height} ${active.unit}`" />
          </template>
          <template #trailing>
            <UIStatusBarToggle v-model="showRulers" :icon="Ruler" label="눈금자 표시">눈금자</UIStatusBarToggle>
            <div class="studio-zoom" aria-label="캔버스 배율" role="group">
              <UIStatusBarButton :icon="Minus" label="축소" :disabled="zoom <= zoomLimits.min" @click="canvasView?.zoomBy(-10)" />
              <UIStatusBarText :text="`${Math.round(zoom)}%`" />
              <UIStatusBarButton :icon="Plus" label="확대" :disabled="zoom >= zoomLimits.max" @click="canvasView?.zoomBy(10)" />
            </div>
          </template>
        </UIStatusBar>
      </template>
    </UIWorkspace>
  </main>
</template>

<style scoped>
.poster-studio {
  --ui-workspace-height: 100%;
  --ui-workspace-inspector-width: min(17rem, 28cqi);
  --ui-workspace-mobile-stage-height: max(19rem, 56dvh);

  block-size: 100%;
  min-inline-size: 0;
  min-block-size: 0;
}

.studio-history {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2xs);
}

.studio-mobile-properties { display: none; }
.studio-tabs { block-size: 100%; }
.studio-tabs :deep([data-pan-tool] .sheet-area:not([data-panning])) { cursor: grab; }
.studio-preview { inline-size: min(100%, 20rem, 43dvh); margin-inline: auto; box-shadow: var(--ui-shadow-elevated); }
.studio-zoom {
  display: grid;
  grid-template-columns: auto 5ch auto;
  align-items: center;
  justify-items: center;
}

@container ui-workspace (inline-size <= 39rem) {
  .poster-studio :deep(.ui-workspace__body) { grid-template-rows: auto minmax(var(--ui-workspace-mobile-stage-height), 1fr); }
  .poster-studio :deep(.ui-workspace__stage) { block-size: 100%; }
  .poster-studio :deep(.ui-workspace__inspector) { display: none; }
  .studio-mobile-properties { display: block; }
}
</style>
