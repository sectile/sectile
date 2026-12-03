<script setup lang="ts">
import { computed, shallowRef, useId, watch } from "vue"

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
  readonly id: string
  readonly detail: string
  readonly summary: string
}

const labelId = useId()
const entries = shallowRef<readonly Entry[]>([])
const latestByStep = shallowRef<Readonly<Record<string, Entry>>>({})
const delays = shallowRef<Record<number, number>>({})
const names = computed(() => new Map(paths.flatMap(path => path.rows.flatMap(row => row.map(step => [step.id, step.name] as const)))))
const latest = computed(() => entries.value.at(-1))
let sequence = 0

function record(id: string, detail: string, summary = detail) {
  const entry = { sequence: ++sequence, id, detail, summary }
  latestByStep.value = { ...latestByStep.value, [id]: entry }
  entries.value = [...entries.value.slice(-11), entry]
}

function clear() {
  entries.value = []
  latestByStep.value = {}
}

watch(entries, (current, previous) => {
  // Events emitted in the same interaction should travel in emission order.
  const lastSequence = previous.at(-1)?.sequence ?? 0
  let step = 0
  delays.value = Object.fromEntries(current.map(entry => [
    entry.sequence,
    entry.sequence > lastSequence ? step++ : delays.value[entry.sequence] ?? 0,
  ]))
})
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template v-if="$slots.header" #header><slot name="header" /></template>
    <slot :record="record" :clear="clear" />
    <template #footer>
      <section class="component-event-flow__diagram" :aria-labelledby="labelId">
        <strong :id="labelId">이벤트 전이도</strong>
        <slot name="summary" />
        <div class="component-event-flow__paths">
          <div v-for="path in paths" :key="path.label" class="component-event-flow__path">
            <div class="component-event-flow__source" :title="path.label">{{ path.label }}</div>
            <div role="group" :aria-label="path.label">
              <div v-for="row in path.rows" :key="row[0]?.id" class="component-event-flow__row" :data-branch="row.length > 1 || undefined">
                <div v-for="step in row" :key="step.id" class="component-event-flow__step">
                  <div class="component-event-flow__edge" aria-hidden="true">
                    <span v-if="latestByStep[step.id]" :key="latestByStep[step.id]?.sequence" class="component-event-flow__travel"
                      :style="{ '--event-flow-step': delays[latestByStep[step.id]?.sequence ?? 0] ?? 0 }"></span>
                  </div>
                  <div class="component-event-flow__node" :aria-current="latest?.id === step.id ? 'true' : undefined">
                    <div class="component-event-flow__node-text" tabindex="0" :title="latestByStep[step.id]?.detail ?? step.detail">
                      <code>{{ step.name }}</code>
                      <span class="component-event-flow__detail">{{ latestByStep[step.id]?.summary ?? step.detail }}</span>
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
          <ol v-else class="component-event-flow__entries" aria-label="최근 이벤트" tabindex="0" reversed>
            <li v-for="entry in entries.toReversed()" :key="entry.sequence" :value="entry.sequence">
              <code>{{ names.get(entry.id) }}</code>
              <span class="component-event-flow__detail">{{ entry.detail }}</span>
            </li>
          </ol>
        </div>
      </section>
    </template>
  </PlaygroundExample>
</template>

<style scoped>
.component-event-flow__diagram {
  container: component-event-paths / inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--ui-space-sm);
  min-inline-size: 0;
  inline-size: min(100%, 46rem);
  box-sizing: border-box;
  margin-inline: auto;
  padding: var(--ui-space-md);
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface-muted);
  font-size: var(--ui-font-size-body-sm);
}

.component-event-flow__paths {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--ui-space-md) var(--ui-space-sm);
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
  block-size: var(--ui-space-xs);
  margin-inline: auto;
  background: var(--ui-color-border-strong);
  content: "";
}

.component-event-flow__row[data-branch] .component-event-flow__node { margin-inline: var(--ui-space-2xs); }

.component-event-flow__row[data-branch] .component-event-flow__step::before {
  position: absolute;
  inset-block-start: var(--ui-space-xs);
  inset-inline-start: 0;
  block-size: 1px;
  inline-size: 100%;
  background: var(--ui-color-border-strong);
  content: "";
}

.component-event-flow__row[data-branch] .component-event-flow__step { position: relative; }

.component-event-flow__row[data-branch] .component-event-flow__step:first-child::before {
  inset-inline-start: 50%;
  inline-size: 50%;
}

.component-event-flow__row[data-branch] .component-event-flow__step:last-child::before { inline-size: 50%; }

.component-event-flow__row[data-branch] .component-event-flow__edge::before,
.component-event-flow__row[data-branch] .component-event-flow__travel {
  inset-block-start: var(--ui-space-xs);
}

.component-event-flow__source,
.component-event-flow__node {
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface);
}

.component-event-flow__source {
  overflow: hidden;
  font-weight: 680;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.component-event-flow__node[aria-current] {
  border-color: var(--ui-color-accent);
  background: var(--ui-color-accent-soft);
}

.component-event-flow__node-text {
  overflow-x: auto;
  scrollbar-width: none;
  white-space: nowrap;
}

.component-event-flow__node:has(.component-event-flow__node-text:focus-visible),
.component-event-flow__entries:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}

.component-event-flow__node-text:focus-visible { outline: none; }

.component-event-flow__detail {
  display: block;
  margin: 0;
  color: var(--ui-color-text-muted);
}

.component-event-flow__edge {
  position: relative;
  block-size: var(--ui-space-md);
  color: var(--ui-color-border-strong);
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

.component-event-flow__step:has([aria-current]) > .component-event-flow__edge { color: var(--ui-color-accent); }

.component-event-flow__travel {
  position: absolute;
  inset: 0;
  opacity: 0;
  pointer-events: none;
}

.component-event-flow__travel::before {
  position: absolute;
  z-index: 1;
  inset-block-start: 0;
  inset-inline: 0;
  inline-size: 0.5rem;
  block-size: 0.5rem;
  margin-inline: auto;
  border: 1px solid var(--ui-color-surface);
  border-radius: 50%;
  background: var(--ui-color-accent);
  translate: 0 -50%;
  content: "";
}

@media (prefers-reduced-motion: no-preference) {
  .component-event-flow__travel {
    animation: component-event-travel var(--ui-motion-fast) linear calc(var(--event-flow-step) * var(--ui-motion-fast));
  }
}

@keyframes component-event-travel {
  from { opacity: 1; transform: translateY(0); }
  99% { opacity: 1; }
  to { opacity: 0; transform: translateY(100%); }
}

.component-event-flow__history { border-block-start: 1px solid var(--ui-color-divider); }

.component-event-flow__history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--ui-space-sm);
}

.component-event-flow__entries {
  display: grid;
  grid-template-columns: minmax(100%, max-content);
  gap: var(--ui-space-2xs);
  max-block-size: 10rem;
  margin: 0;
  padding-inline-start: 0;
  overflow: auto;
  list-style-position: inside;
  white-space: nowrap;
}

.component-event-flow__entries .component-event-flow__detail { padding-inline-start: 3ch; }
</style>
