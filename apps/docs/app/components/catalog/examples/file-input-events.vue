<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { internalFileInputOf, selectInternalSampleFiles } from '~/utils/internal-sample-files'
import Example, { type DragChange, type TraceEntry } from '../sources/file-input-events.vue'

const example = useTemplateRef('example')
const mounted = ref(false)
onMounted(() => { mounted.value = true })

const latest = shallowRef<DragChange>()

type EventName = TraceEntry['name']

type SampleDragEvent = 'dragenter' | 'dragleave' | 'drop'

type MotionPart = EventName | 'enter' | 'return' | 'drag-event' | 'drop' | 'request' | 'model-to-change'
  | `${'change' | 'reject'}-${'arm' | 'branch'}`

type MotionStyle = { '--file-input-event-step': number; '--file-input-event-length'?: number }

const diagramId = useId()

const disabled = ref(false)

const trace = ref<TraceEntry[]>([])

const sampleDrag = shallowRef<DataTransfer>()

const sampleUnavailable = ref(false)

watch(latest, change => {
  if (change?.dragging === false) sampleDrag.value = undefined
}, { flush: 'sync' })

const dragging = computed(() => latest.value?.dragging === true)

const canUseSamples = computed(() => mounted.value && !disabled.value && !dragging.value)

const exitReasons = ['leave', 'drop', 'unavailable'] as const

function eventNode(name: EventName) {
  const entries = trace.value.filter(entry => entry.name === name)
  return { name, count: entries.length, latest: entries.at(-1) }
}

const dragNode = computed(() => eventNode('dragChange'))

const lastDragReason = computed(() => dragNode.value.latest ? latest.value?.cause : undefined)

const selectionPaths = computed(() => [
  { label: '허용', outcome: 'change', nodes: [eventNode('update:modelValue'), eventNode('change')] },
  { label: '거절', outcome: 'reject', nodes: [eventNode('reject')] },
] as const)

const lastSelection = computed(() => trace.value.findLast(entry => entry.name === 'change' || entry.name === 'reject')?.name)

const newestFirst = computed(() => trace.value.toReversed())

const motion = shallowRef<Partial<Record<MotionPart, MotionStyle>>>({})

watch(() => trace.value.length, (_, previous) => {
  // Vue batches the notifications emitted by a single file selection or drop.
  const recent = trace.value.slice(previous)
  const steps: Partial<Record<MotionPart, MotionStyle>> = {}
  let step = 0

  function travel(part: MotionPart, length = 1) {
    steps[part] = { '--file-input-event-step': step, '--file-input-event-length': length }
    step += length
  }

  function arrive(name: EventName) {
    steps[name] = { '--file-input-event-step': step }
  }

  const reason = recent.some(entry => entry.name === 'dragChange') ? latest.value?.cause : undefined
  if (reason) {
    travel(reason === 'enter' ? 'enter' : 'return', 1.5)
    travel('drag-event', 0.5)
    arrive('dragChange')
  }

  const outcome = recent.findLast(entry => entry.name === 'change' || entry.name === 'reject')?.name
  if (outcome === 'change' || outcome === 'reject') {
    if (reason === 'drop') travel('drop', 0.5)
    travel('request', 0.5)
    travel(`${outcome}-arm`)
    travel(`${outcome}-branch`, 0.5)
    if (outcome === 'change') {
      arrive('update:modelValue')
      travel('model-to-change', 0.75)
    }
    arrive(outcome)
  }

  motion.value = steps
})

const motionKey = computed(() => trace.value.at(-1)?.sequence)

function sampleFile() {
  return new File(['검토 메모'], '검토 메모.txt', { type: 'text/plain' })
}

function selectLargeSample() {
  selectInternalSampleFiles(example.value, [new File(['x'.repeat(128)], '회의록 전문.txt', { type: 'text/plain' })])
}

function dispatchSampleDrag(type: SampleDragEvent, dataTransfer: DataTransfer) {
  internalFileInputOf(example.value)?.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }))
}

function startSampleDrag() {
  if (typeof DataTransfer !== 'function' || typeof DragEvent !== 'function') {
    sampleUnavailable.value = true
    return
  }

  const transfer = new DataTransfer()
  transfer.items.add(sampleFile())
  dispatchSampleDrag('dragenter', transfer)
  sampleDrag.value = dragging.value ? transfer : undefined
  sampleUnavailable.value = !sampleDrag.value
}

function finishSampleDrag(type: Exclude<SampleDragEvent, 'dragenter'>) {
  if (sampleDrag.value) dispatchSampleDrag(type, sampleDrag.value)
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="샘플 파일">
        <div class="file-input-events__actions" role="group" :aria-labelledby="labelID">
          <UIButton size="sm" variant="outline" :disabled="!canUseSamples" @click="selectInternalSampleFiles(example, [sampleFile()])">샘플 파일 선택</UIButton>
          <UIButton size="sm" variant="outline" :disabled="!canUseSamples" @click="selectLargeSample">용량 초과 파일 선택</UIButton>
        </div>
      </InternalExampleControl>
      <InternalExampleControl v-slot="{ labelID }" label="샘플 드래그">
        <div class="file-input-events__actions" role="group" :aria-labelledby="labelID">
          <UIButton size="sm" variant="outline" :disabled="!canUseSamples" @click="startSampleDrag">끌어오기</UIButton>
          <UIButton size="sm" variant="outline" :disabled="!sampleDrag" @click="finishSampleDrag('drop')">놓기</UIButton>
          <UIButton size="sm" variant="outline" :disabled="!sampleDrag" @click="finishSampleDrag('dragleave')">벗어나기</UIButton>
        </div>
      </InternalExampleControl>
      <UISwitch v-model="disabled" variant="outline" size="sm" label="입력 비활성화" :disabled="!mounted" />
    </template>
    <Example ref="example" :disabled v-model:trace="trace" v-model:drag-change="latest" />
    <section class="file-input-events__diagram" :aria-labelledby="diagramId">
      <strong :id="diagramId">이벤트 전이도</strong>
      <p v-if="sampleUnavailable" role="status">샘플 드래그를 시작하지 못했습니다. 컴퓨터의 파일을 끌어 놓아 보세요.</p>

      <div class="file-input-events__graph">
        <div class="file-input-events__drag-flow" role="group" aria-label="드래그 상태와 전이">
          <div class="file-input-events__states">
            <div class="file-input-events__state" :aria-current="!dragging ? 'true' : undefined">
              <code>idle</code><small>{{ dragging ? '대기' : '현재 상태' }}</small>
            </div>
            <div class="file-input-events__routes">
              <div class="file-input-events__edge file-input-events__route" :data-active="lastDragReason === 'enter' || undefined">
                <code class="file-input-events__edge-label">enter</code>
                <span v-if="motion.enter" :key="motionKey" class="file-input-events__travel" :style="motion.enter" aria-hidden="true"></span>
              </div>
              <div class="file-input-events__edge file-input-events__route" data-return
                :data-active="Boolean(lastDragReason && !dragging) || undefined">
                <span class="file-input-events__edge-label">대기로 복귀</span>
                <span v-if="motion.return" :key="motionKey" class="file-input-events__travel" :style="motion.return" aria-hidden="true"></span>
              </div>
            </div>
            <div class="file-input-events__state" :aria-current="dragging ? 'true' : undefined">
              <code>dragging</code><small>{{ dragging ? '현재 상태' : '끌어오는 중' }}</small>
            </div>
          </div>
          <div class="file-input-events__reasons" role="group" aria-label="대기로 복귀하는 이유">
            <code v-for="reason in exitReasons" :key="reason" :data-active="lastDragReason === reason || undefined">{{ reason }}</code>
          </div>
        </div>
        <div class="file-input-events__edge" :data-active="Boolean(lastDragReason) || undefined" aria-hidden="true">
          <span v-if="motion['drag-event']" :key="motionKey" class="file-input-events__travel" :style="motion['drag-event']"></span>
        </div>
        <div class="file-input-events__node" :data-active="dragNode.count > 0 || undefined">
          <div class="file-input-events__node-text" tabindex="0" :title="dragNode.latest?.detail">
            <div class="file-input-events__node-label"><code>{{ dragNode.name }}</code><span>{{ dragNode.count }}회</span></div>
            <p>{{ dragNode.latest?.detail ?? '발생 대기' }}</p>
          </div>
          <span v-if="motion.dragChange" :key="motionKey" class="file-input-events__arrival" :style="motion.dragChange" aria-hidden="true"></span>
        </div>
        <div class="file-input-events__edge file-input-events__drop-edge" :data-active="Boolean(motion.drop) || undefined">
          <code class="file-input-events__edge-label">drop</code>
          <span v-if="motion.drop" :key="motionKey" class="file-input-events__travel" :style="motion.drop" aria-hidden="true"></span>
        </div>
        <strong class="file-input-events__source">파일 변경 요청</strong>
        <div class="file-input-events__edge file-input-events__stem" :data-active="Boolean(lastSelection) || undefined"
          :data-outcome="lastSelection" aria-hidden="true">
          <span v-if="motion.request" :key="motionKey" class="file-input-events__travel" :style="motion.request"></span>
        </div>
        <div class="file-input-events__junction" aria-hidden="true">
          <span v-for="path in selectionPaths" :key="path.outcome" :data-outcome="path.outcome"
            :data-active="lastSelection === path.outcome || undefined">
            <span v-if="motion[`${path.outcome}-arm`]" :key="motionKey" class="file-input-events__travel"
              :style="motion[`${path.outcome}-arm`]"></span>
          </span>
        </div>
        <div class="file-input-events__paths">
          <div v-for="path in selectionPaths" :key="path.outcome" class="file-input-events__path"
            :data-active="lastSelection === path.outcome || undefined" :data-outcome="path.outcome">
            <div class="file-input-events__edge" :data-active="lastSelection === path.outcome || undefined" aria-hidden="true">
              <span class="file-input-events__edge-label">{{ path.label }}</span>
              <span v-if="motion[`${path.outcome}-branch`]" :key="motionKey" class="file-input-events__travel"
                :style="motion[`${path.outcome}-branch`]"></span>
            </div>
            <ol class="file-input-events__nodes" :aria-label="`${path.label} 이벤트 순서`">
              <li v-for="(node, index) in path.nodes" :key="node.name">
                <div v-if="index" class="file-input-events__edge" :data-active="lastSelection === path.outcome || undefined" aria-hidden="true">
                  <span v-if="motion['model-to-change']" :key="motionKey" class="file-input-events__travel" :style="motion['model-to-change']"></span>
                </div>
                <div class="file-input-events__node" :data-active="lastSelection === path.outcome || undefined">
                  <div class="file-input-events__node-text" tabindex="0" :title="node.latest?.detail">
                    <div class="file-input-events__node-label"><code>{{ node.name }}</code><span>{{ node.count }}회</span></div>
                    <p>{{ node.latest?.detail ?? '발생 대기' }}</p>
                  </div>
                  <span v-if="motion[node.name]" :key="motionKey" class="file-input-events__arrival" :style="motion[node.name]" aria-hidden="true"></span>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </div>

      <div class="file-input-events__history">
        <div class="file-input-events__history-header">
          <strong>이벤트 기록</strong>
          <UIButton size="sm" variant="ghost" :disabled="!trace.length" @click="trace = []">기록 지우기</UIButton>
        </div>
        <div role="log" aria-label="이벤트 기록, 최신순">
          <p v-if="!trace.length" class="file-input-events__empty">아직 발생한 이벤트 없음</p>
          <ol v-else reversed class="file-input-events__entries" aria-label="최근 이벤트" tabindex="0">
            <li v-for="entry in newestFirst" :key="entry.sequence" :value="entry.sequence">
              <code>{{ entry.name }}</code>
              <span>{{ entry.detail }}</span>
            </li>
          </ol>
        </div>
      </div>
    </section>
  </InternalExample>
</template>

<style scoped>
.file-input-events__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
}

.file-input-events__diagram {
  --file-input-event-edge: var(--opus-color-border-strong);
  --file-input-event-accent: var(--opus-color-accent-ink);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-xs);
  min-inline-size: 0;
  inline-size: min(100%, 46rem);
  box-sizing: border-box;
  margin-inline: auto;
  padding: var(--opus-space-md);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface-muted);
  font-size: var(--opus-font-size-body);
}

.file-input-events__graph {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.file-input-events__drag-flow {
  display: grid;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-xs);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-sm);
}

.file-input-events__states {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(4.75rem, 28%, 8rem) minmax(0, 1fr);
}

.file-input-events__routes {
  display: grid;
  align-content: center;
  gap: var(--opus-space-2xs);
}

.file-input-events__state,
.file-input-events__node,
.file-input-events__source {
  min-inline-size: 0;
  padding: var(--opus-space-xs) var(--opus-space-sm);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-surface);
}

.file-input-events__state {
  display: grid;
  place-content: center;
  min-block-size: 4rem;
  padding-inline: var(--opus-space-2xs);
  text-align: center;
  white-space: nowrap;
}

.file-input-events__state[aria-current],
.file-input-events__node[data-active] { border-color: var(--opus-color-accent-line); }

.file-input-events__state[aria-current] { background: var(--opus-color-accent-soft); }

.file-input-events__node { position: relative; }

.file-input-events__node-text {
  overflow-x: auto;
  scrollbar-width: none;
  white-space: nowrap;
}

.file-input-events__node:has(.file-input-events__node-text:focus-visible),
.file-input-events__entries:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

.file-input-events__node-text:focus-visible { outline: none; }

.file-input-events__edge {
  position: relative;
  display: grid;
  align-items: center;
  /* Long enough for the arrowhead to keep a stem. */
  min-block-size: 2rem;
  color: var(--file-input-event-edge);
  font-size: var(--opus-font-size-caption);
}

.file-input-events__edge::before,
.file-input-events__edge::after {
  position: absolute;
  inset-inline: 0;
  margin-inline: auto;
  background: currentColor;
  content: "";
}

.file-input-events__edge::before {
  inset-block: 0;
  inline-size: 1px;
}

.file-input-events__edge::after {
  inset-block-end: 0;
  inline-size: 0.5rem;
  block-size: 0.375rem;
  clip-path: polygon(0 0, 100% 0, 50% 100%);
}

.file-input-events__edge-label {
  justify-self: start;
  margin-inline-start: calc(50% + var(--opus-space-xs));
  color: var(--opus-color-text-muted);
  white-space: nowrap;
}

.file-input-events__edge[data-active],
.file-input-events__edge[data-active] .file-input-events__edge-label,
.file-input-events__reasons [data-active] { color: var(--file-input-event-accent); }

.file-input-events__edge[data-active] .file-input-events__edge-label,
.file-input-events__reasons [data-active] { font-weight: 750; }

.file-input-events__route {
  grid-template-rows: auto 0.5rem;
  min-block-size: auto;
}

.file-input-events__route .file-input-events__edge-label {
  justify-self: center;
  margin: 0;
}

.file-input-events__route::before {
  inset-block: auto 0.21875rem;
  inline-size: 100%;
  block-size: 1px;
}

.file-input-events__route::after {
  inset-inline: auto 0;
  inline-size: 0.375rem;
  block-size: 0.5rem;
  clip-path: polygon(0 0, 100% 50%, 0 100%);
}

.file-input-events__route[data-return]::after {
  inset-inline: 0 auto;
  rotate: 180deg;
}

.file-input-events__reasons {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--opus-space-xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
}

.file-input-events__source {
  justify-self: center;
  text-align: center;
}

.file-input-events__stem::after { content: none; }

.file-input-events__junction,
.file-input-events__paths {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.file-input-events__junction {
  justify-self: center;
  inline-size: calc(50% + 1px);
  block-size: 1px;
}

.file-input-events__junction > span {
  position: relative;
  background: var(--file-input-event-edge);
}
.file-input-events__junction > span[data-active] { background: var(--file-input-event-accent); }

.file-input-events__graph [data-outcome="reject"] { --file-input-event-accent: var(--opus-color-danger-ink); }

.file-input-events__path .file-input-events__node[data-active] {
  border-color: var(--file-input-event-accent);
  background: color-mix(in srgb, var(--file-input-event-accent) 8%, var(--opus-color-surface));
}

.file-input-events__nodes { list-style: none; margin: 0 var(--opus-space-2xs); padding: 0; }

.file-input-events__node-label,
.file-input-events__history-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--opus-space-2xs) var(--opus-space-xs);
}

.file-input-events__node-label { min-inline-size: max-content; }

/* The clear action sits at the start edge, next to the log title. */
.file-input-events__history-header { flex-wrap: wrap; justify-content: start; }

.file-input-events__node-label code { font-weight: 680; }

.file-input-events__node p,
.file-input-events__empty {
  margin: var(--opus-space-2xs) 0 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
}

.file-input-events__travel,
.file-input-events__arrival {
  --file-input-event-delay: calc(var(--opus-motion-fast) * var(--file-input-event-step));
  position: absolute;
  inset: 0;
  opacity: 0;
  pointer-events: none;
}

.file-input-events__travel { z-index: 1; }

.file-input-events__travel::before {
  position: absolute;
  inset-block-start: 0;
  inset-inline: 0;
  margin-inline: auto;
  inline-size: 0.5rem;
  block-size: 0.5rem;
  border: 1px solid var(--opus-color-surface);
  border-radius: 50%;
  background: var(--file-input-event-accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--file-input-event-accent) 22%, transparent);
  translate: 0 -50%;
  content: "";
}

.file-input-events__route .file-input-events__travel {
  inset-block-start: auto;
  block-size: 0.5rem;
}

.file-input-events__route .file-input-events__travel,
.file-input-events__junction .file-input-events__travel {
  --file-input-event-x: 100%;
  --file-input-event-y: 0%;
}

.file-input-events__route .file-input-events__travel::before,
.file-input-events__junction .file-input-events__travel::before {
  inset-block-start: 50%;
  inset-inline: 0 auto;
  margin-inline: 0;
  translate: -50% -50%;
}

:is(.file-input-events__route[data-return], .file-input-events__junction > [data-outcome="change"]) > .file-input-events__travel {
  --file-input-event-x: -100%;
}

:is(.file-input-events__route[data-return], .file-input-events__junction > [data-outcome="change"]) > .file-input-events__travel::before {
  inset-inline: auto 0;
  translate: 50% -50%;
}

.file-input-events__arrival {
  border-radius: inherit;
  background: color-mix(in srgb, var(--file-input-event-accent) 13%, transparent);
  box-shadow: inset 0 0 0 1px var(--file-input-event-accent);
}

@media (prefers-reduced-motion: no-preference) {
  .file-input-events__travel {
    animation: file-input-event-travel calc(var(--opus-motion-fast) * var(--file-input-event-length)) linear var(--file-input-event-delay);
  }

  .file-input-events__arrival {
    animation: file-input-event-arrive var(--opus-motion-standard) var(--opus-ease-out) var(--file-input-event-delay);
  }
}

@keyframes file-input-event-travel {
  from { opacity: 1; transform: translate(0, 0); }
  99% { opacity: 1; }
  to { opacity: 0; transform: translate(var(--file-input-event-x, 0%), var(--file-input-event-y, 100%)); }
}

@keyframes file-input-event-arrive {
  from { opacity: 1; }
  to { opacity: 0; }
}

.file-input-events__history { border-block-start: 1px solid var(--opus-color-divider); }

.file-input-events__entries {
  display: grid;
  grid-template-columns: minmax(100%, max-content);
  gap: var(--opus-space-2xs);
  max-block-size: 11rem;
  margin: 0;
  padding-inline-start: 0;
  overflow: auto;
  list-style-position: inside;
  white-space: nowrap;
}

.file-input-events__entries li > span {
  display: block;
  padding-inline-start: 3ch;
  color: var(--opus-color-text-muted);
}
</style>
