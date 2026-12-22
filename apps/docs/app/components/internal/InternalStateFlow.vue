<script setup lang="ts">
import { computed, shallowRef, useId, useTemplateRef } from 'vue'
import type { EventFlow, FlowEdge, FlowEvent, FlowState } from '~/data/component-event-flows'

defineOptions({ inheritAttrs: false })

const { flow } = defineProps<{ flow: EventFlow }>()

interface Entry {
  readonly sequence: number
  readonly id: string
  readonly detail: string
}

const labelID = useId()
const entries = shallowRef<readonly Entry[]>([])
/** The transitions of the last move, through any passing states, and the payloads received on them. */
const position = shallowRef<{ readonly taken: readonly FlowEdge[]; readonly received: ReadonlyMap<string, string> }>({
  taken: [],
  received: new Map(),
})
const transitions = computed(() => {
  const found: { from: FlowState; edge: FlowEdge }[] = []
  const visit = (from: FlowState) => {
    for (const edge of from.next ?? []) {
      found.push({ from, edge })
      visit(edge.to)
    }
  }
  visit(flow.start)
  return found
})
const names = computed(() => new Map(
  [...transitions.value.flatMap(({ edge }) => edge.events), ...flow.others ?? []].map((event: FlowEvent) => [event.id, event.name]),
))
/** Before any move, and after clearing, the flow is in its start state. */
const current = computed(() => position.value.taken.at(-1)?.to ?? flow.start)
/** What the status region reads out after each received event. */
const announcement = shallowRef('')
const historyHeading = useTemplateRef('historyHeading')
let sequence = 0

function record(id: string, detail: string) {
  entries.value = [...entries.value.slice(-11), { sequence: ++sequence, id, detail }]
  advance(id, detail)
  announcement.value = `현재 상태 ${current.value.label}, 받은 이벤트 ${names.value.get(id) ?? id}`
}

function advance(id: string, detail: string) {
  const { taken, received } = position.value
  const last = taken.at(-1)
  // An event the current transition already received only updates its payload; it does not start the path again.
  if (last?.events.some(event => event.id === id)) {
    position.value = { taken, received: new Map(received).set(id, detail) }
    return
  }
  const matches = transitions.value.filter(({ edge }) => edge.events.some(event => event.id === id))
  // The same event can leave several states, so the current one decides.
  const next = matches.find(({ from }) => from.state === last?.to.state) ?? matches[0]
  if (!next) return
  const continues = next.from === last?.to && next.from.passing
  position.value = {
    taken: continues ? [...taken, next.edge] : [next.edge],
    received: new Map(continues ? received : []).set(id, detail),
  }
}

function clear() {
  entries.value = []
  position.value = { taken: [], received: new Map() }
  announcement.value = ''
}

// The button disables itself once the history is empty, so focus moves to the history heading instead of the page.
function clearHistory() {
  clear()
  historyHeading.value?.focus()
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template v-if="$slots.header" #header><slot name="header" /></template>
    <div class="internal-state-flow__layout">
      <div class="internal-state-flow__body">
        <div class="internal-state-flow__stage">
          <slot :record="record" :clear="clear" />
        </div>
        <section class="internal-state-flow" :aria-labelledby="labelID">
          <strong :id="labelID">상태 전이도</strong>
          <p class="internal-state-flow__muted">둥근 칸은 상태, 화살표는 그 상태를 바꿀 때 받는 이벤트입니다. 굵게 강조된 화살표는 마지막 동작이 지나온 경로입니다.</p>
          <InternalStateNode :node="flow.start" :current :taken="position.taken" :received="position.received" />
          <p class="visually-hidden" role="status">{{ announcement }}</p>
          <div class="internal-state-flow__history">
            <div class="internal-state-flow__history-header">
              <strong ref="historyHeading" class="internal-state-flow__history-heading" tabindex="-1">받은 순서</strong>
              <UIButton size="sm" variant="ghost" :disabled="!entries.length" @click="clearHistory">기록 지우기</UIButton>
            </div>
            <p v-if="!entries.length" class="internal-state-flow__muted">아직 받은 이벤트 없음</p>
            <ol v-else class="internal-state-flow__entries" aria-label="최근 이벤트" tabindex="0" reversed>
              <li v-for="entry in entries.toReversed()" :key="entry.sequence" :value="entry.sequence">
                <code>{{ names.get(entry.id) }}</code>
                <span class="internal-state-flow__muted">{{ entry.detail }}</span>
              </li>
            </ol>
          </div>
        </section>
      </div>
    </div>
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </InternalExample>
</template>

<style scoped>
.internal-state-flow__layout {
  container: internal-state-flow / inline-size;
  inline-size: 100%;
}

.internal-state-flow__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-md);
  align-items: start;
}

.internal-state-flow__stage {
  display: grid;
  justify-items: center;
  min-inline-size: 0;
}

/* Side by side, an example that grows, such as an opened list, never moves the diagram. */
@container internal-state-flow (width >= 46rem) {
  .internal-state-flow__body { grid-template-columns: fit-content(22rem) minmax(0, 1fr); }
  .internal-state-flow__stage { justify-items: start; }
}

.internal-state-flow {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-sm);
  min-inline-size: 0;
  inline-size: min(100%, 46rem);
  box-sizing: border-box;
  margin-inline: auto;
  padding: var(--opus-space-md);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface-muted);
  font-size: var(--opus-font-size-body-sm);
}

.internal-state-flow__muted {
  margin: 0;
  color: var(--opus-color-text-muted);
}

.internal-state-flow__history { border-block-start: 1px solid var(--opus-color-divider); }

.internal-state-flow__history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--opus-space-sm);
}

.internal-state-flow__entries {
  max-block-size: 10rem;
  margin: 0;
  padding-inline-start: 0;
  overflow: auto;
  list-style-position: inside;
}

.internal-state-flow__entries code { margin-inline-end: var(--opus-space-xs); }

.internal-state-flow__entries:focus-visible,
.internal-state-flow__history-heading:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

.visually-hidden {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  clip-path: inset(50%);
  overflow: hidden;
  white-space: nowrap;
}
</style>
