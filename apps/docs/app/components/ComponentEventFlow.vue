<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useId } from 'vue'

defineOptions({ inheritAttrs: false })

interface EventStep {
  readonly id: string
  readonly name: string
  readonly detail: string
}

const { paths } = defineProps<{
  paths: readonly { readonly label: string; readonly rows: readonly (readonly EventStep[])[] }[]
}>()

interface Entry {
  readonly sequence: number
  /** The reader's action that led to this event. */
  readonly action: number
  readonly id: string
  readonly detail: string
  readonly summary: string
}

const labelId = useId()
const entries = shallowRef<readonly Entry[]>([])
const names = computed(() => new Map(paths.flatMap(path => path.rows.flatMap(row => row.map(step => [step.id, step.name] as const)))))
/** The events of each action in emission order, latest action first. */
const actions = computed(() => {
  const grouped = new Map<number, Entry[]>()
  for (const entry of entries.value) {
    const group = grouped.get(entry.action)
    if (group) group.push(entry)
    else grouped.set(entry.action, [entry])
  }
  return [...grouped].reverse()
})
/** What the latest action did to each step: its positions in the emission order and its last payload. */
const fired = computed(() => {
  const steps = new Map<string, { order: string; entry: Entry }>()
  actions.value[0]?.[1].forEach((entry, index) => {
    const previous = steps.get(entry.id)
    steps.set(entry.id, { order: previous ? `${previous.order}, ${index + 1}` : String(index + 1), entry })
  })
  return steps
})
let sequence = 0
let action = 0
let acted = true

function record(id: string, detail: string, summary = detail) {
  if (acted) action++
  acted = false
  entries.value = [...entries.value.slice(-23), { sequence: ++sequence, action, id, detail, summary }]
}

function clear() {
  entries.value = []
  acted = true
}

// A press or a key starts the next action; the events it causes, however late, stay together until the next one.
// The window listens first, so an event a component emits from its own document listener already belongs to it.
const markAction = () => { acted = true }
onMounted(() => {
  window.addEventListener('pointerdown', markAction, true)
  window.addEventListener('keydown', markAction, true)
})
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', markAction, true)
  window.removeEventListener('keydown', markAction, true)
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template v-if="$slots.header" #header><slot name="header" /></template>
    <slot :record="record" :clear="clear" />
    <section class="component-event-flow__diagram" :aria-labelledby="labelId">
      <strong :id="labelId">이벤트 전이도</strong>
      <p class="component-event-flow__detail">마지막 조작에서 발생한 이벤트에 순서 번호를 표시합니다.</p>
      <slot name="summary" />
      <div class="component-event-flow__paths">
        <div v-for="path in paths" :key="path.label" class="component-event-flow__path">
          <div class="component-event-flow__source" :title="path.label">{{ path.label }}</div>
          <div role="group" :aria-label="path.label">
            <div v-for="row in path.rows" :key="row[0]?.id" class="component-event-flow__row" :data-branch="row.length > 1 || undefined">
              <div v-for="step in row" :key="step.id" class="component-event-flow__step">
                <div class="component-event-flow__edge" aria-hidden="true"></div>
                <div class="component-event-flow__node" :data-fired="fired.has(step.id) || undefined">
                  <span v-if="fired.has(step.id)" class="component-event-flow__order" role="img"
                    :aria-label="`발생 순서 ${fired.get(step.id)?.order}`">{{ fired.get(step.id)?.order }}</span>
                  <div class="component-event-flow__node-text" tabindex="0" :title="fired.get(step.id)?.entry.detail ?? step.detail">
                    <code>{{ step.name }}</code>
                    <span class="component-event-flow__detail">{{ fired.get(step.id)?.entry.summary ?? step.detail }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="component-event-flow__history">
        <div class="component-event-flow__history-header">
          <strong>발생 순서</strong>
          <UIButton size="sm" variant="ghost" :disabled="!entries.length" @click="clear">기록 지우기</UIButton>
        </div>
        <p v-if="!entries.length" class="component-event-flow__detail">아직 발생한 이벤트 없음</p>
        <div v-else class="component-event-flow__entries" role="group" aria-label="최근 이벤트" tabindex="0">
          <div v-for="([key, group], index) in actions" :key="key" class="component-event-flow__action" :data-latest="index === 0 || undefined">
            <span class="component-event-flow__detail">{{ index === 0 ? '마지막 조작' : `${index}번 전 조작` }}</span>
            <ol>
              <li v-for="entry in group" :key="entry.sequence">
                <code>{{ names.get(entry.id) }}</code>
                <span class="component-event-flow__detail">{{ entry.detail }}</span>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </section>
  </InternalExample>
</template>

<style scoped>
.component-event-flow__diagram {
  container: component-event-paths / inline-size;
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

.component-event-flow__paths {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-md) var(--opus-space-sm);
  align-items: start;
}

@container component-event-paths (width >= 19rem) {
  .component-event-flow__paths { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

.component-event-flow__path:only-child,
.component-event-flow__path:has([data-branch]),
.component-event-flow__path:has([data-branch]) + .component-event-flow__path:last-child { grid-column: 1 / -1; }

.component-event-flow__row[data-branch] {
  position: relative;
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
}

.component-event-flow__row[data-branch]::before {
  position: absolute;
  inset-block-start: 0;
  inset-inline: 0;
  inline-size: 1px;
  block-size: var(--opus-space-xs);
  margin-inline: auto;
  background: var(--opus-color-border-strong);
  content: "";
}

.component-event-flow__row[data-branch] .component-event-flow__node { margin-inline: var(--opus-space-2xs); }

.component-event-flow__row[data-branch] .component-event-flow__step::before {
  position: absolute;
  inset-block-start: var(--opus-space-xs);
  inset-inline-start: 0;
  block-size: 1px;
  inline-size: 100%;
  background: var(--opus-color-border-strong);
  content: "";
}

.component-event-flow__row[data-branch] .component-event-flow__step { position: relative; }

.component-event-flow__row[data-branch] .component-event-flow__step:first-child::before {
  inset-inline-start: 50%;
  inline-size: 50%;
}

.component-event-flow__row[data-branch] .component-event-flow__step:last-child::before { inline-size: 50%; }

.component-event-flow__row[data-branch] .component-event-flow__edge::before {
  inset-block-start: var(--opus-space-xs);
}

.component-event-flow__source,
.component-event-flow__node {
  padding: var(--opus-space-xs) var(--opus-space-sm);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-surface);
}

.component-event-flow__source {
  overflow: hidden;
  font-weight: 680;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.component-event-flow__node {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
}

.component-event-flow__node[data-fired] {
  border-color: var(--opus-color-accent);
  background: var(--opus-color-accent-soft);
}

.component-event-flow__order {
  flex: none;
  min-inline-size: 1.5rem;
  padding-inline: var(--opus-space-2xs);
  border-radius: 1rem;
  background: var(--opus-color-accent);
  color: var(--opus-color-on-accent);
  font-weight: 700;
  line-height: 1.5rem;
  text-align: center;
  white-space: nowrap;
}

.component-event-flow__node-text {
  flex: 1;
  min-inline-size: 0;
  overflow-x: auto;
  scrollbar-width: none;
  white-space: nowrap;
}

.component-event-flow__node:has(.component-event-flow__node-text:focus-visible),
.component-event-flow__entries:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

.component-event-flow__node-text:focus-visible { outline: none; }

.component-event-flow__detail {
  display: block;
  margin: 0;
  color: var(--opus-color-text-muted);
}

.component-event-flow__edge {
  position: relative;
  block-size: var(--opus-space-md);
  color: var(--opus-color-border-strong);
}

.component-event-flow__edge::before,
.component-event-flow__edge::after {
  position: absolute;
  inset-inline: 0;
  margin-inline: auto;
  background: currentColor;
  content: "";
}

.component-event-flow__edge::before { inset-block: 0; inline-size: 1px; }

.component-event-flow__edge::after {
  inset-block-end: 0;
  inline-size: 0.5rem;
  block-size: 0.375rem;
  clip-path: polygon(0 0, 100% 0, 50% 100%);
}

.component-event-flow__step:has([data-fired]) > .component-event-flow__edge { color: var(--opus-color-accent); }

.component-event-flow__history { border-block-start: 1px solid var(--opus-color-divider); }

.component-event-flow__history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--opus-space-sm);
}

.component-event-flow__entries {
  display: grid;
  grid-template-columns: minmax(100%, max-content);
  gap: var(--opus-space-sm);
  max-block-size: 16rem;
  overflow: auto;
  white-space: nowrap;
}

.component-event-flow__action:not([data-latest]) { opacity: 0.6; }

.component-event-flow__action ol {
  display: grid;
  gap: var(--opus-space-2xs);
  margin: 0;
  padding-inline-start: 0;
  list-style-position: inside;
}

.component-event-flow__action li > .component-event-flow__detail { padding-inline-start: 3ch; }
</style>
