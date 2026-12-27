<script setup lang="ts">
import { CloseIcon, defineComponentHandlers, FitIcon, ZoomInIcon, ZoomOutIcon, type CanvasViewportView } from '@sectile/opus'
import { Grid2X2, PanelRight, Plus } from '@lucide/vue'
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import WorkspaceCanvas from './compositions/WorkspaceCanvas.vue'
import WorkspaceLayout from './compositions/WorkspaceLayout.vue'

const { fitOnOpen } = defineProps<{ fitOnOpen?: boolean }>()
const formats = {
  print: { width: 210, height: 150, unit: 'mm', pixelsPerUnit: 2, step: 5 },
  digital: { width: 420, height: 300, unit: 'px', pixelsPerUnit: 1, step: 10 },
}
const starterObjects = [
  { id: 'block', name: '공연 제목', x: 60, y: 54, width: 120, height: 68 },
  { id: 'circle', name: '극단 로고', x: 250, y: 62, width: 88, height: 88 },
  { id: 'bar', name: '예매 안내', x: 118, y: 184, width: 172, height: 62 },
]
const zoomLimits = { min: 25, max: 160 }

function createDocument(value: string, label: string, format: keyof typeof formats) {
  const canvas = formats[format]
  const factor = canvas.pixelsPerUnit
  const view: CanvasViewportView | null = fitOnOpen ? null : { x: 0, y: 0, zoom: 100 }
  return {
    value, label, canvas, selectedId: 'block', view,
    objects: starterObjects.map(object => ({ ...object, x: object.x / factor, y: object.y / factor,
      width: object.width / factor, height: object.height / factor })),
  }
}

const initialDocuments = [createDocument('print', '인쇄 시안', 'print'), createDocument('digital', '웹 시안', 'digital')]
const documents = ref(initialDocuments)
const activeID = ref('print')
let nextDocument = 1
const activeDocument = computed(() => documents.value.find(document => document.value === activeID.value))
const tabItems = computed(() => documents.value.map(({ value, label }) => ({ value, label })))
const canvas = computed(() => activeDocument.value?.canvas ?? formats.print)
const selected = computed(() => activeDocument.value?.objects.find(object => object.id === activeDocument.value?.selectedId))
const showGrid = ref(true)
const showProperties = ref(true)
const zoom = computed(() => activeDocument.value?.view?.zoom ?? 100)
const preview = useTemplateRef<InstanceType<typeof WorkspaceCanvas>>('preview')
const layoutId = useId()
const dimensions = [
  { id: 'width', label: '가로' }, { id: 'height', label: '세로' },
  { id: 'x', label: 'X' }, { id: 'y', label: 'Y' },
] as const
type Dimension = typeof dimensions[number]['id']
const pairedDimension: Record<Dimension, Dimension> = { width: 'x', x: 'width', height: 'y', y: 'height' }
const fields = dimensions.map(item => ({
  ...item,
  controlID: `${layoutId}-${item.id}`,
  handlers: defineComponentHandlers('TextField', {
    'update:modelValue'(value) {
      editDimension(item.id, String(value))
    },
  }),
}))
const drafts = ref<Record<Dimension, string>>({ width: '', height: '', x: '', y: '' })
const errors = computed(() => Object.fromEntries(dimensions.map(({ id }) => [id, readDimension(id).error])))

watch(selected, (object) => {
  if (!object) return
  drafts.value = { width: String(object.width), height: String(object.height), x: String(object.x), y: String(object.y) }
}, { immediate: true })

const addDocumentHandlers = defineComponentHandlers('Button', {
  click() {
    const number = nextDocument++
    const document = createDocument(`draft-${number}`, `인쇄 시안 ${number + 1}`, 'print')
    documents.value = [...documents.value, document]
    activeID.value = document.value
  },
})

function closeDocument(value: string) {
  const index = documents.value.findIndex(document => document.value === value)
  if (index === -1) return
  documents.value = documents.value.filter(document => document.value !== value)
  if (activeID.value === value) activeID.value = (documents.value[index] ?? documents.value[index - 1])?.value ?? ''
}

const documentHandlers = defineComponentHandlers('Tabs', {
  'reorderRequest'(values) {
    const documentsById = new Map(documents.value.map(document => [document.value, document]))
    const ordered = values.map(value => documentsById.get(value))
    if (ordered.length === documents.value.length && ordered.every(document => document !== undefined)) documents.value = ordered
  },
})

function readDimension(field: Dimension) {
  const text = drafts.value[field].trim()
  const value = Number(text)
  const object = selected.value
  if (!object) return { value, error: undefined }
  const limits = { width: canvas.value.width - object.x, height: canvas.value.height - object.y, x: canvas.value.width - object.width, y: canvas.value.height - object.height }
  const min = field === 'width' || field === 'height' ? 1 : 0
  const max = limits[field]
  const valid = text !== '' && Number.isFinite(value) && value >= min && value <= max
  return { value, error: valid ? undefined : `${min}~${max} ${canvas.value.unit} 사이로 입력하세요.` }
}

function editDimension(field: Dimension, text: string) {
  drafts.value[field] = text
  const next = readDimension(field)
  const object = selected.value
  if (next.error || !object) return
  object[field] = next.value

  const paired = pairedDimension[field]
  const pending = readDimension(paired)
  if (!pending.error) object[paired] = pending.value
}
</script>

<template>
  <WorkspaceLayout label="작업 캔버스" :properties="showProperties && selected ? fields : undefined"
    :inspector-id="`${layoutId}-inspector`">
    <template #header>
      <strong class="workspace-title">레이아웃 초안</strong>
      <UIIconButton :icon="PanelRight" label="속성 패널" size="sm" variant="outline" :aria-expanded="showProperties"
        :aria-controls="showProperties ? `${layoutId}-inspector` : undefined" @click="showProperties = !showProperties" />
    </template>

    <template #tools>
      <UIToggleButton v-model="showGrid" :icon="Grid2X2" label="격자 표시" size="sm" variant="ghost" />
      <UIIconButton :icon="FitIcon" label="캔버스 맞춤" size="sm" variant="ghost" :disabled="!activeDocument" @click="preview?.fit()" />
    </template>

    <UITabs v-model="activeID" class="workspace-tabs" variant="soft" reorderable activation-mode="manual" :items="tabItems"
      label="열린 작업" v-bind="documentHandlers">
      <template #tab-end="{ item, disabled }">
        <UIIconButton :icon="CloseIcon" :label="`${item.label} 닫기`" size="sm" variant="ghost" :disabled="disabled" @click="closeDocument(item.value)" />
      </template>
      <template #end>
        <UIIconButton :icon="Plus" label="새 작업 탭" size="sm" variant="ghost" v-bind="addDocumentHandlers" />
      </template>
      <template #panel="{ item }">
        <WorkspaceCanvas v-if="activeDocument?.value === item.value" ref="preview" v-model:view="activeDocument.view"
          :canvas="canvas" :zoom-limits="zoomLimits" :grid="showGrid">
          <UIPrimitive v-for="object in activeDocument.objects" :key="object.id" as="button" type="button" class="sheet-object" :data-object="object.id"
            :style="{ left: `${object.x / canvas.width * 100}%`, top: `${object.y / canvas.height * 100}%`, width: `${object.width / canvas.width * 100}%`, height: `${object.height / canvas.height * 100}%` }"
            :aria-pressed="object.id === activeDocument.selectedId" :aria-label="object.name" @click="activeDocument.selectedId = object.id" />
        </WorkspaceCanvas>
      </template>
      <template #empty><p class="workspace-empty">새 작업 탭을 열어 시안을 편집하세요.</p></template>
    </UITabs>

    <template #inspector-heading>
      <strong v-if="selected" class="workspace-inspector-heading">{{ selected.name }} 속성</strong>
    </template>
    <template #property="{ item }">
      <UITextField :id="item.controlID" :model-value="drafts[item.id]" inputmode="decimal" size="sm"
        :aria-invalid="errors[item.id] ? 'true' : undefined"
        :aria-describedby="errors[item.id] ? `${item.controlID}-error` : undefined"
        v-bind="item.handlers">
        <template #trailing>{{ canvas.unit }}</template>
      </UITextField>
      <p v-if="errors[item.id]" :id="`${item.controlID}-error`" role="status" class="workspace-error">{{ errors[item.id] }}</p>
    </template>

    <template v-if="activeDocument" #status>
      <UIStatusBar>
        <template #leading>
          <UIStatusBarText label="캔버스 크기" :text="`${canvas.width} × ${canvas.height} ${canvas.unit}`" />
        </template>
        <template #trailing>
          <div class="workspace-zoom" role="group" aria-label="캔버스 배율">
            <UIStatusBarButton :icon="ZoomOutIcon" label="축소" :disabled="zoom <= zoomLimits.min" @click="preview?.zoomBy(-10)" />
            <UIStatusBarText :text="`${Math.round(zoom)}%`" />
            <UIStatusBarButton :icon="ZoomInIcon" label="확대" :disabled="zoom >= zoomLimits.max" @click="preview?.zoomBy(10)" />
          </div>
        </template>
      </UIStatusBar>
    </template>
  </WorkspaceLayout>
</template>

<style scoped>
.workspace-tabs { block-size: 100%; }

.workspace-empty {
  margin: 0;
  padding: var(--opus-space-lg);
  color: var(--opus-color-text-muted);
}

.workspace-title,
.workspace-inspector-heading {
  font-size: var(--opus-font-size-body-sm);
  font-weight: 650;
}

.workspace-inspector-heading {
  display: block;
  margin-block-end: var(--opus-space-sm);
}

.workspace-error { margin: var(--opus-space-xs) 0 0; color: var(--opus-color-danger-ink); font-size: var(--opus-font-size-caption); }

.workspace-zoom {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
  font-variant-numeric: tabular-nums;
}

.sheet-object {
  position: absolute;
  box-sizing: border-box;
  padding: 0;
  border: 1px solid var(--opus-color-border-strong);
  border-radius: var(--opus-radius-xs);
  background: var(--opus-color-surface-muted);
  cursor: pointer;
}

.sheet-object[data-object="circle"] { border-radius: var(--opus-radius-full); }
.sheet-object[aria-pressed="true"] { outline: 2px solid var(--opus-color-accent-line); outline-offset: 3px; }
.sheet-object:focus-visible { box-shadow: 0 0 0 4px var(--opus-color-focus); }
</style>
