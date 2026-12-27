<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { Pause, Play, Printer } from '@lucide/vue'
import { computed, ref, watch } from 'vue'

const jobs = [
  { id: 'PR-241', title: '밤의 정원 공연 포스터', paper: 'A3 미색지 160 g/m²', ink: '네이비 / 라임', total: 96 },
  { id: 'PR-242', title: '모루 아트홀 좌석 안내', paper: 'A4 백색지 120 g/m²', ink: '블랙', total: 32 },
  { id: 'PR-243', title: '온유 쇼룸 엽서', paper: 'A5 미색지 200 g/m²', ink: '버건디 / 블랙', total: 64 },
  { id: 'PR-240', title: '11월 상영 일정표', paper: 'A4 백색지 120 g/m²', ink: '블랙', total: 48 },
]
const jobsById = new Map(jobs.map(job => [job.id, job]))
const queue = ref<readonly string[]>(['PR-241', 'PR-242', 'PR-243'])
const done = ref(['PR-240'])
const activeID = ref<string>()
const running = ref(false)
const printed = ref(0)
const current = computed(() => jobsById.get(activeID.value ?? queue.value[0] ?? ''))
const phase = computed(() => running.value ? '인쇄 중' : activeID.value ? '일시 정지' : '대기')

watch(running, (working, _, onCleanup) => {
  if (!working) return
  const job = current.value
  if (!job) return
  const timer = setInterval(() => {
    printed.value = Math.min(printed.value + 4, job.total)
    if (printed.value < job.total) return
    done.value.unshift(job.id)
    running.value = false
    activeID.value = undefined
    printed.value = 0
  }, 450)
  onCleanup(() => clearInterval(timer))
}, { flush: 'sync' })

const togglePrintingHandlers = defineComponentHandlers('Button', {
  click() {
    if (running.value) {
      running.value = false
      return
    }
    if (!current.value) return
    if (!activeID.value) {
      activeID.value = current.value.id
      queue.value = queue.value.slice(1)
    }
    running.value = true
  },
})
</script>

<template>
  <main class="print-queue" aria-label="인쇄 대기열">
    <header class="print-header">
      <h1><Printer aria-hidden="true" />인쇄 대기열</h1>
      <span>리소 인쇄기 01</span>
    </header>
    <div class="print-body">
      <section class="print-current" aria-label="인쇄 작업">
        <div class="print-current__heading">
          <h2>{{ activeID ? '현재 작업' : '다음 작업' }}</h2>
          <UIBadge v-if="current" :tone="running ? 'accent' : activeID ? 'warning' : 'neutral'" dot>{{ phase }}</UIBadge>
        </div>
        <template v-if="current">
          <div class="print-job">
            <span>{{ current.id }}</span>
            <h3>{{ current.title }}</h3>
            <UIDescriptionList density="compact" :items="[
              { id: 'paper', label: '용지', value: current.paper },
              { id: 'ink', label: '잉크', value: current.ink },
              { id: 'total', label: '인쇄 수량', value: `${current.total}장` },
            ]" />
          </div>
          <div class="print-output" v-if="activeID">
            <span>출력 매수</span><strong>{{ printed }} / {{ current.total }}장</strong>
            <UIProgress class="print-progress" label="출력 매수" :value="printed" :max="current.total" />
          </div>
          <div class="print-actions">
            <UIButton size="sm" :icon="running ? Pause : Play" :variant="running ? 'outline' : 'solid'" v-bind="togglePrintingHandlers">
              {{ running ? '일시 정지' : activeID ? '인쇄 재개' : '인쇄 시작' }}
            </UIButton>
          </div>
        </template>
        <p v-else class="print-empty" role="status">대기 중인 작업을 모두 인쇄했습니다.</p>
      </section>

      <div class="print-log">
        <section aria-label="대기 작업">
          <h2>대기 중 <span>{{ queue.length }}건</span></h2>
          <UISequenceReorder v-if="queue.length" v-model:items="queue" label="대기 작업 순서" keyboard-mode="preview"
            v-slot="{ interaction, getPreviewState }">
            <UIReorderGroup as="ol" :interaction="interaction" :get-preview-state="getPreviewState">
              <UISequenceReorderItem v-for="id in queue" :key="id" :value="id" as="li" :aria-label="jobsById.get(id)?.title">
                <span class="print-log__row">
                  <strong>{{ jobsById.get(id)?.title }}</strong><span>{{ jobsById.get(id)?.total }}장</span>
                </span>
              </UISequenceReorderItem>
              <template #preview="{ id }">
                <span class="print-log__row">
                  <strong>{{ jobsById.get(id)?.title }}</strong><span>{{ jobsById.get(id)?.total }}장</span>
                </span>
              </template>
            </UIReorderGroup>
            <UIReorderFeedback :interaction="interaction">
              <template #lift="{ id }">
                <span class="print-log__row">
                  <strong>{{ jobsById.get(id)?.title }}</strong><span>{{ jobsById.get(id)?.total }}장</span>
                </span>
              </template>
            </UIReorderFeedback>
          </UISequenceReorder>
          <p v-else class="print-empty">대기 중인 작업이 없습니다.</p>
        </section>
        <section aria-label="출력 완료">
          <h2>출력 완료 <span>{{ done.length }}건</span></h2>
          <ul class="print-done" aria-live="polite">
            <li v-for="id in done" :key="id">
              <span class="print-log__row">
                <strong>{{ jobsById.get(id)?.title }}</strong><span>{{ jobsById.get(id)?.total }}장</span>
              </span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </main>
</template>

<style scoped>
.print-queue {
  container: print-queue / inline-size;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  block-size: 100%;
  background: var(--opus-color-surface-muted);
}

.print-header, .print-header h1, .print-current__heading, .print-log__row {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
}

.print-header {
  justify-content: space-between;
  flex-wrap: wrap;
  padding: var(--opus-space-sm) var(--opus-space-lg);
  border-block-end: 1px solid var(--opus-color-divider);
  background: var(--opus-color-surface);
}

.print-header h1, .print-body h2, .print-body h3 { margin: 0; }
.print-header h1 { font-size: var(--opus-font-size-lg); }
.print-header svg { inline-size: 1em; block-size: 1em; color: var(--opus-color-accent-ink); }
.print-header span, .print-job > span, .print-log h2 span, .print-log__row > span, .print-empty { font-size: var(--opus-font-size-body-sm); color: var(--opus-color-text-muted); }
.print-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(18rem, 0.92fr); align-content: start; gap: var(--opus-space-lg); padding: var(--opus-space-lg); overflow: auto; }
.print-current { display: grid; align-content: start; gap: var(--opus-space-lg); min-inline-size: 0; padding: var(--opus-space-lg); border: 1px solid var(--opus-color-divider); border-radius: var(--opus-panel-radius); background: var(--opus-color-surface); }
.print-current__heading { justify-content: space-between; }
.print-body h2 { font-size: var(--opus-font-size-body); }
.print-job h3 { margin-block: var(--opus-space-xs) var(--opus-space-md); font-size: var(--opus-font-size-lg); overflow-wrap: anywhere; }
.print-output { display: grid; grid-template-columns: 1fr auto; gap: var(--opus-space-xs) var(--opus-space-sm); font-variant-numeric: tabular-nums; }
.print-progress { grid-column: 1 / -1; }
.print-actions { display: flex; }
.print-log { display: grid; align-content: start; min-inline-size: 0; gap: var(--opus-space-lg); }
.print-log h2 { display: flex; align-items: baseline; gap: var(--opus-space-sm); margin-block-end: var(--opus-space-xs); }
.print-log h2 span { font-weight: 450; }
.print-log__row { inline-size: 100%; min-inline-size: 0; justify-content: space-between; }
.print-log__row > span { white-space: nowrap; }
.print-done { margin: 0; padding: 0; list-style: none; }
.print-done li { padding: var(--opus-space-sm); border-block-end: 1px solid var(--opus-color-divider); }
.print-empty { margin: 0; }

@container print-queue (inline-size <= 42rem) {
  .print-body { grid-template-columns: minmax(0, 1fr); gap: var(--opus-space-md); padding: var(--opus-space-md); }
}
</style>
