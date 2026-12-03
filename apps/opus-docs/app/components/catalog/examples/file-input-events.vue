<script setup lang="ts">
import { Button, FileInput, Switch, useComponentEvent } from "@connextable/ui"
import { ArrowDownToLine, Paperclip } from "@lucide/vue"
import { computed, ref, shallowRef, useId, useTemplateRef, watch } from "vue"

type EventName = "change:dragState" | "update:modelValue" | "accept:selection" | "reject:selection"
type SampleDragEvent = "dragenter" | "dragleave" | "dragend" | "drop"
type TraceEntry = { sequence: number; name: EventName; detail: string }
type MotionPart = EventName | "enter" | "return" | "drag-event" | "drop" | "request" | "model-to-change"
  | `${"accept:selection" | "reject:selection"}-${"arm" | "branch"}`
type MotionStyle = { "--file-input-event-step": number; "--file-input-event-length"?: number }

const input = useTemplateRef<InstanceType<typeof FileInput>>("input")
const sampleTarget = useTemplateRef<HTMLElement>("sampleTarget")
const diagramId = useId()
const disabled = ref(false)
const trace = ref<TraceEntry[]>([])
const sampleDrag = shallowRef<DataTransfer>()
const sampleUnavailable = ref(false)
const drag = useComponentEvent(input, "change:dragState")
const dragging = computed(() => drag.value?.current === "dragging")
const canUseSamples = computed(() => Boolean(input.value) && !disabled.value && !dragging.value)
const exitReasons = ["leave", "drop", "cancel", "unavailable"] as const

function record(name: EventName, detail: string) {
  trace.value.push({ sequence: trace.value.length + 1, name, detail })
}

function describeFiles(files: readonly File[]) {
  return files.map(file => `${file.name} (${file.size} B)`).join(", ") || "선택한 파일 없음"
}

useComponentEvent(input, "change:dragState", ({ previous, current, reason }) => {
  if (current === "idle") sampleDrag.value = undefined
  record("change:dragState", `${previous} → ${current} (${reason})`)
})
useComponentEvent(input, "update:modelValue", files => record("update:modelValue", describeFiles(files)))
useComponentEvent(input, "accept:selection", ({ value, detail }) => record("accept:selection", `${describeFiles(value)} / ${detail.source}`))
useComponentEvent(input, "reject:selection", ({ error }) => record("reject:selection", error.code))

function eventNode(name: EventName) {
  const entries = trace.value.filter(entry => entry.name === name)
  return { name, count: entries.length, latest: entries.at(-1) }
}

const dragNode = computed(() => eventNode("change:dragState"))
const lastDragReason = computed(() => dragNode.value.latest ? drag.value?.reason : undefined)
const selectionPaths = computed(() => [
  { label: "허용", outcome: "accept:selection", nodes: [eventNode("update:modelValue"), eventNode("accept:selection")] },
  { label: "거절", outcome: "reject:selection", nodes: [eventNode("reject:selection")] },
] as const)
const lastSelection = computed(() => trace.value.findLast(entry => entry.name === "accept:selection" || entry.name === "reject:selection")?.name)
const newestFirst = computed(() => trace.value.toReversed())
const motion = shallowRef<Partial<Record<MotionPart, MotionStyle>>>({})
const motionKey = computed(() => trace.value.at(-1)?.sequence)

watch(() => trace.value.length, (_, previous) => {
  // Vue batches the notifications emitted by a single file selection or drop.
  const recent = trace.value.slice(previous)
  const steps: Partial<Record<MotionPart, MotionStyle>> = {}
  let step = 0

  function travel(part: MotionPart, length = 1) {
    steps[part] = { "--file-input-event-step": step, "--file-input-event-length": length }
    step += length
  }

  function arrive(name: EventName) {
    steps[name] = { "--file-input-event-step": step }
  }

  const reason = recent.some(entry => entry.name === "change:dragState") ? drag.value?.reason : undefined
  if (reason) {
    travel(reason === "enter" ? "enter" : "return", 1.5)
    travel("drag-event", 0.5)
    arrive("change:dragState")
  }

  const outcome = recent.findLast(entry => entry.name === "accept:selection" || entry.name === "reject:selection")?.name
  if (outcome === "accept:selection" || outcome === "reject:selection") {
    if (reason === "drop") travel("drop", 0.5)
    travel("request", 0.5)
    travel(`${outcome}-arm`)
    travel(`${outcome}-branch`, 0.5)
    if (outcome === "accept:selection") {
      arrive("update:modelValue")
      travel("model-to-change", 0.75)
    }
    arrive(outcome)
  }

  motion.value = steps
})

function sampleFile() {
  return new File(["검토 메모"], "검토 메모.txt", { type: "text/plain" })
}

function selectLargeSample() {
  input.value?.selectFiles([new File(["x".repeat(128)], "용량 초과.txt", { type: "text/plain" })])
}

function dispatchSampleDrag(type: SampleDragEvent, dataTransfer: DataTransfer) {
  sampleTarget.value?.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }))
}

function startSampleDrag() {
  if (typeof DataTransfer !== "function" || typeof DragEvent !== "function") {
    sampleUnavailable.value = true
    return
  }

  const transfer = new DataTransfer()
  transfer.items.add(sampleFile())
  dispatchSampleDrag("dragenter", transfer)
  sampleDrag.value = dragging.value ? transfer : undefined
  sampleUnavailable.value = !sampleDrag.value
}

function finishSampleDrag(type: Exclude<SampleDragEvent, "dragenter">) {
  if (sampleDrag.value) dispatchSampleDrag(type, sampleDrag.value)
}
</script>

<template>
  <div class="file-input-events">
    <div class="file-input-events__layout">
      <div class="ui-field file-input-events__controls">
        <FileInput ref="input" :disabled="disabled" label="검토 파일" variant="card" accept="text/plain" :max-file-size="64">
          <template #picker="{ files, dragging: overPicker }">
            <Button class="file-input-events__picker" variant="outline" block :data-dragging="overPicker || undefined"
              :label="files.length ? '다시 선택' : '파일 선택'">
              <span ref="sampleTarget" class="file-input-events__picker-content">
                <ArrowDownToLine v-if="overPicker" :size="20" aria-hidden="true" />
                <Paperclip v-else :size="20" aria-hidden="true" />
                <strong>{{ overPicker ? '파일을 놓으세요' : files.length ? '다시 선택' : '파일 선택' }}</strong>
                <small>{{ disabled ? '파일 선택 비활성화' : '파일을 끌어 놓거나 붙여넣을 수 있어요.' }}</small>
              </span>
            </Button>
          </template>
        </FileInput>
        <div class="file-input-events__actions">
          <Button size="sm" variant="outline" :disabled="!canUseSamples" @click="input?.selectFiles([sampleFile()])">샘플 파일 선택</Button>
          <Button size="sm" variant="outline" :disabled="!canUseSamples" @click="selectLargeSample">용량 초과 파일 선택</Button>
        </div>
        <fieldset class="file-input-events__drag-controls">
          <legend>샘플 드래그</legend>
          <div class="file-input-events__actions">
            <Button size="sm" variant="outline" :disabled="!canUseSamples" @click="startSampleDrag">끌어오기</Button>
            <Button size="sm" variant="outline" :disabled="!sampleDrag" @click="finishSampleDrag('drop')">놓기</Button>
            <Button size="sm" variant="outline" :disabled="!sampleDrag" @click="finishSampleDrag('dragleave')">벗어나기</Button>
            <Button size="sm" variant="outline" :disabled="!sampleDrag" @click="finishSampleDrag('dragend')">취소</Button>
          </div>
          <p v-if="sampleUnavailable" role="status">샘플 드래그를 시작하지 못했습니다. 컴퓨터의 파일을 끌어 놓아 보세요.</p>
        </fieldset>
        <Switch v-model="disabled" size="sm" label="입력 비활성화" :disabled="!input" />
      </div>

      <section class="file-input-events__diagram" :aria-labelledby="diagramId">
        <strong :id="diagramId">이벤트 전이도</strong>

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
            <div class="file-input-events__node-label"><code>{{ dragNode.name }}</code><span>{{ dragNode.count }}회</span></div>
            <p>{{ dragNode.latest?.detail ?? '발생 대기' }}</p>
            <span v-if="motion['change:dragState']" :key="motionKey" class="file-input-events__arrival" :style="motion['change:dragState']" aria-hidden="true"></span>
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
                    <div class="file-input-events__node-label"><code>{{ node.name }}</code><span>{{ node.count }}회</span></div>
                    <p>{{ node.latest?.detail ?? '발생 대기' }}</p>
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
            <Button size="sm" variant="ghost" :disabled="!trace.length" @click="trace = []">기록 지우기</Button>
          </div>
          <div role="log" aria-label="이벤트 기록, 최신순">
            <p v-if="!trace.length" class="file-input-events__empty">아직 발생한 이벤트 없음</p>
            <ol v-else reversed class="file-input-events__entries">
              <li v-for="entry in newestFirst" :key="entry.sequence" :value="entry.sequence">
                <code>{{ entry.name }}</code>
                <span>{{ entry.detail }}</span>
              </li>
            </ol>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.file-input-events {
  container: file-input-events / inline-size;
  inline-size: min(100%, 68rem);
}

.file-input-events__layout {
  display: grid;
  gap: var(--ui-space-lg);
  align-items: start;
}

@container file-input-events (width >= 42rem) {
  .file-input-events__layout { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); }
}

.file-input-events__controls { min-inline-size: 0; }

.file-input-events__picker {
  min-block-size: 8rem;
  border-style: dashed;
  background: var(--ui-color-surface-muted);
  white-space: normal;
}

.file-input-events__picker[data-dragging] {
  border-color: var(--ui-color-accent);
  background: var(--ui-color-accent-soft);
}

.file-input-events__picker-content {
  display: grid;
  justify-items: center;
  gap: var(--ui-space-xs);
  padding-block: var(--ui-space-sm);
  text-align: center;
}

.file-input-events__picker-content :is(svg, small) { color: var(--ui-color-text-muted); }
.file-input-events__picker[data-dragging] svg { color: var(--ui-color-accent); }

.file-input-events__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-xs);
}

.file-input-events__drag-controls {
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.file-input-events__drag-controls legend {
  padding: 0 0 var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.file-input-events__diagram {
  --file-input-event-edge: var(--ui-color-border-strong);
  --file-input-event-accent: var(--ui-color-accent);
  display: grid;
  gap: var(--ui-space-xs);
  min-inline-size: 0;
  padding: var(--ui-space-md);
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface-muted);
  font-size: var(--ui-font-size-body-sm);
  overflow-wrap: anywhere;
}

.file-input-events__graph {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.file-input-events__drag-flow {
  display: grid;
  gap: var(--ui-space-xs);
  padding: var(--ui-space-xs);
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-sm);
}

.file-input-events__states {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(4.75rem, 28%, 8rem) minmax(0, 1fr);
}

.file-input-events__routes {
  display: grid;
  align-content: center;
  gap: var(--ui-space-2xs);
}

.file-input-events__state,
.file-input-events__node,
.file-input-events__source {
  min-inline-size: 0;
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface);
}

.file-input-events__state {
  display: grid;
  place-content: center;
  min-block-size: 4rem;
  padding-inline: var(--ui-space-2xs);
  text-align: center;
}

.file-input-events__state[aria-current],
.file-input-events__node[data-active] { border-color: var(--ui-color-accent); }

.file-input-events__state[aria-current] { background: var(--ui-color-accent-soft); }

.file-input-events__node { position: relative; }

.file-input-events__edge {
  position: relative;
  display: grid;
  align-items: center;
  min-block-size: var(--ui-space-md);
  color: var(--file-input-event-edge);
  font-size: var(--ui-font-size-metadata);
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
  margin-inline-start: calc(50% + var(--ui-space-xs));
  color: var(--ui-color-text-muted);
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
  gap: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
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

.file-input-events__graph [data-outcome="reject:selection"] { --file-input-event-accent: var(--ui-color-danger); }

.file-input-events__path .file-input-events__node[data-active] {
  border-color: var(--file-input-event-accent);
  background: color-mix(in srgb, var(--file-input-event-accent) 8%, var(--ui-color-surface));
}

.file-input-events__nodes { list-style: none; margin: 0 var(--ui-space-2xs); padding: 0; }

.file-input-events__node-label,
.file-input-events__history-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--ui-space-2xs) var(--ui-space-xs);
}

.file-input-events__node-label code { font-weight: 680; }
.file-input-events__node-label span { white-space: nowrap; }

.file-input-events__node p,
.file-input-events__empty {
  margin: var(--ui-space-2xs) 0 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

.file-input-events__travel,
.file-input-events__arrival {
  --file-input-event-delay: calc(var(--ui-motion-fast) * var(--file-input-event-step));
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
  border: 1px solid var(--ui-color-surface);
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

:is(.file-input-events__route[data-return], .file-input-events__junction > [data-outcome="accept:selection"]) > .file-input-events__travel {
  --file-input-event-x: -100%;
}

:is(.file-input-events__route[data-return], .file-input-events__junction > [data-outcome="accept:selection"]) > .file-input-events__travel::before {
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
    animation: file-input-event-travel calc(var(--ui-motion-fast) * var(--file-input-event-length)) linear var(--file-input-event-delay);
  }

  .file-input-events__arrival {
    animation: file-input-event-arrive var(--ui-motion-standard) var(--ui-ease-out) var(--file-input-event-delay);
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

.file-input-events__history { border-block-start: 1px solid var(--ui-color-divider); }

.file-input-events__entries {
  display: grid;
  gap: var(--ui-space-2xs);
  max-block-size: 11rem;
  margin: 0;
  padding-inline-start: var(--ui-space-lg);
  overflow-y: auto;
}

.file-input-events__entries li > span { display: block; color: var(--ui-color-text-muted); }
</style>
