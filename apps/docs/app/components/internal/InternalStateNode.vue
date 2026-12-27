<script setup lang="ts">
import type { FlowEdge, FlowState } from '~/data/component-event-flows'

defineProps<{
  node: FlowState
  /** The state the flow is in: the end of the last move, or the start before any. */
  current: FlowState
  /** The transitions of the last move. */
  taken: readonly FlowEdge[]
  /** The payloads of the events received on them. */
  received: ReadonlyMap<string, string>
}>()
</script>

<template>
  <div class="internal-state-node">
    <div class="internal-state-node__state" :aria-current="current === node ? 'true' : undefined">
      <strong>{{ node.label }}</strong>
      <span v-if="current === node" class="internal-state-node__tag">현재</span>
    </div>
    <ul v-if="node.next" class="internal-state-node__branches" :data-branch="node.next.length > 1 || undefined">
      <li v-for="edge in node.next" :key="edge.events[0]?.id" class="internal-state-node__branch">
        <div class="internal-state-node__edge" :data-taken="taken.includes(edge) || undefined">
          <span v-if="taken.includes(edge)" class="visually-hidden">지나온 경로</span>
          <div v-for="event in edge.events" :key="event.id" class="internal-state-node__event"
            :data-received="(taken.includes(edge) && received.has(event.id)) || undefined">
            <code>{{ event.name }}</code>
            <span>{{ (taken.includes(edge) && received.get(event.id)) || event.hint }}</span>
            <span v-if="taken.includes(edge) && received.has(event.id)" class="internal-state-node__tag">받음</span>
          </div>
        </div>
        <InternalStateNode :node="edge.to" :current="current" :taken="taken" :received="received" />
      </li>
    </ul>
  </div>
</template>

<style scoped>
.internal-state-node {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  align-content: start;
  justify-self: stretch;
  min-inline-size: 0;
}

.internal-state-node__state {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-xs) var(--opus-space-md);
  border: 2px solid var(--opus-color-border-strong);
  border-radius: 2rem;
  background: var(--opus-color-surface);
}

.internal-state-node__state[aria-current] {
  border-color: var(--opus-color-accent-line);
  background: var(--opus-color-accent);
  color: var(--opus-color-on-accent);
}

.internal-state-node__tag { font-size: 0.75em; }

.visually-hidden {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  clip-path: inset(50%);
  overflow: hidden;
  white-space: nowrap;
}

/* Branches always sit side by side: stacked, they would read as one sequence. */
.internal-state-node__branches {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  justify-self: stretch;
  margin: 0;
  padding: 0;
  list-style: none;
}

.internal-state-node__branches[data-branch] {
  position: relative;
  padding-block-start: var(--opus-space-sm);
}

.internal-state-node__branches[data-branch]::before,
.internal-state-node__branches[data-branch] > .internal-state-node__branch::before {
  position: absolute;
  inset-block-start: 0;
  background: var(--opus-color-border-strong);
  content: "";
}

.internal-state-node__branches[data-branch]::before {
  inset-inline: 0;
  inline-size: 2px;
  block-size: var(--opus-space-sm);
  margin-inline: auto;
}

/* The bar lies where the branch lines start, at the end of the stem from the state above. */
.internal-state-node__branches[data-branch] > .internal-state-node__branch::before {
  inset-inline: 0;
  block-size: 2px;
}

.internal-state-node__branches[data-branch] > .internal-state-node__branch:first-child::before { inset-inline-start: 50%; }
.internal-state-node__branches[data-branch] > .internal-state-node__branch:last-child::before { inset-inline-end: 50%; }

.internal-state-node__branch {
  position: relative;
  padding-inline: var(--opus-space-2xs);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  align-content: start;
}

.internal-state-node__edge {
  position: relative;
  display: grid;
  justify-items: center;
  justify-self: stretch;
  gap: 0.875rem;
  /* The line shows above and below the events, and more below so the arrowhead keeps a stem. */
  padding-block: 0.875rem 1.75rem;
  color: var(--opus-color-text-muted);
  text-align: center;
}

.internal-state-node__edge::before {
  position: absolute;
  inset-block: 0;
  inset-inline: 0;
  inline-size: 2px;
  margin-inline: auto;
  background: var(--opus-color-border-strong);
  content: "";
}

.internal-state-node__edge::after {
  position: absolute;
  inset-block-end: 0;
  inset-inline: 0;
  inline-size: 0.625rem;
  block-size: 0.5rem;
  margin-inline: auto;
  background: var(--opus-color-border-strong);
  clip-path: polygon(0 0, 100% 0, 50% 100%);
  content: "";
}

/* The path the last move took is thicker as well as accented, so it does not rely on color alone. */
.internal-state-node__edge[data-taken]::before {
  inline-size: 4px;
  background: var(--opus-color-accent-line);
}

.internal-state-node__edge[data-taken]::after {
  inline-size: 0.875rem;
  block-size: 0.625rem;
  background: var(--opus-color-accent-line);
}

.internal-state-node__event {
  position: relative;
  z-index: 1;
  max-inline-size: 100%;
  box-sizing: border-box;
  padding: var(--opus-space-2xs) var(--opus-space-xs);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-surface);
  overflow-wrap: anywhere;
}

.internal-state-node__event code {
  display: block;
  color: var(--opus-color-text);
}

.internal-state-node__event[data-received] {
  border-color: var(--opus-color-accent-line);
  background: var(--opus-color-accent-soft);
}

.internal-state-node__event .internal-state-node__tag {
  display: block;
  color: var(--opus-color-text);
  font-weight: 600;
}

/* Lines, bars and arrowheads are drawn with backgrounds, which forced colors would remove. */
@media (forced-colors: active) {
  .internal-state-node__branches[data-branch]::before,
  .internal-state-node__branches[data-branch] > .internal-state-node__branch::before,
  .internal-state-node__edge::before,
  .internal-state-node__edge::after {
    forced-color-adjust: none;
    background: CanvasText;
  }

  .internal-state-node__edge[data-taken]::before,
  .internal-state-node__edge[data-taken]::after { background: Highlight; }

  .internal-state-node__state[aria-current] { border-color: Highlight; }

  .internal-state-node__event[data-received] {
    border: 2px solid Highlight;
  }
}
</style>
