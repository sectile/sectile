<script setup lang="ts">
import { History } from '@lucide/vue'
import { computed, ref, shallowRef, useId, useTemplateRef } from 'vue'
import { defineComponentHandlers, useDataSource } from '@sectile/opus'

const prefix = useId()

const scrollport = useTemplateRef<HTMLElement>('scrollport')

type Activity = { id: string; title: string; actor: string; time: string; detail: string }
const { initialHistory, total, readEarlier } = defineProps<{
  initialHistory: readonly Activity[]
  total: number
  // Reads what stands before the entry; `null` asks for the latest ones.
  readEarlier: (before: string | null, signal: AbortSignal) => Promise<readonly Activity[]>
}>()
const visible = shallowRef(initialHistory)

const items = computed(() => visible.value.map(({ id }) => id))

const start = computed(() => total - visible.value.length)

const revision = ref(0)

const requestGeneration = ref(0)

const failed = defineModel<boolean>('failed', { default: false })

const status = defineModel<string>('status', { default: '' })

const reader = useDataSource({
  read: (before: string | null, { signal }) => readEarlier(before, signal),
})

const feedHandlers = defineComponentHandlers('Feed', {
  async requestWindow({ anchor, requestGeneration: generation }) {
    failed.value = false
    status.value = '이전 상담 기록을 불러오는 중입니다.'
    const outcome = await reader.request(anchor)
    if (outcome.status === 'canceled') return
    if (outcome.status === 'failed') {
      failed.value = true
      status.value = '이전 기록을 불러오지 못했습니다. 다시 시도할 수 있습니다.'
    } else {
      visible.value = [...outcome.result, ...visible.value]
      revision.value += 1
      status.value = start.value > 0
        ? `이전 상담 기록 ${outcome.result.length}건을 추가했습니다.`
        : '전체 상담 기록을 불러왔습니다.'
    }
    requestGeneration.value = generation
  },
})
</script>

<template>
  <div class="feed-demo">
    <header class="feed-demo__header">
      <strong>배송지 정정 문의</strong>
      <span class="feed-demo__meta">CS-1042 ({{ visible.length }} / {{ total }}건)</span>
    </header>
    <UIFeed
      v-slot="{ pending }" :items="items" :start="start" :total="total"
      :revision="revision" :request-generation="requestGeneration"
      :scrollport="scrollport ?? undefined" label="배송지 정정 상담 기록"
      class="feed-demo__list" v-bind="feedHandlers"
    >
      <UIFeedLoadEarlier v-if="start > 0" as-child>
        <UIButton :icon="History" variant="outline" size="sm">
          {{ pending === "before" ? "이전 기록 불러오는 중…" : failed ? "이전 기록 다시 시도" : "이전 상담 기록 불러오기" }}
        </UIButton>
      </UIFeedLoadEarlier>
      <div ref="scrollport" class="feed-demo__scroll">
        <UIFeedItem
          v-for="event in visible" :key="event.id" :value="event.id"
          :aria-labelledby="`${prefix}-${event.id}`" class="feed-demo__entry"
        >
          <div class="feed-demo__row">
            <h4 :id="`${prefix}-${event.id}`" class="feed-demo__title">{{ event.title }}</h4>
            <time class="feed-demo__time" :datetime="event.time">{{ event.time }}</time>
          </div>
          <p>{{ event.detail }}</p>
          <span class="feed-demo__meta">{{ event.actor }}</span>
        </UIFeedItem>
      </div>
    </UIFeed>
  </div>
</template>

<style scoped>
.feed-demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-md);
  inline-size: min(100%, 34rem);
}

.feed-demo__header,
.feed-demo__row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--opus-space-xs) var(--opus-space-md);
}

.feed-demo__header {
  align-items: center;
}

.feed-demo__list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-sm);
  inline-size: 100%;
}

.feed-demo__scroll {
  display: grid;
  max-block-size: 21rem;
  overflow: auto;
  gap: var(--opus-space-sm);
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.feed-demo__entry {
  display: grid;
  gap: var(--opus-space-xs);
}

.feed-demo .feed-demo__title {
  margin: 0;
  color: var(--opus-color-text);
  font-size: var(--opus-font-size-body);
  font-weight: 650;
  line-height: 1.4;
}

.feed-demo__entry p {
  margin: 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.feed-demo__meta {
  margin: 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.feed-demo__time {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  font-variant-numeric: tabular-nums;
}

.feed-demo__row > .feed-demo__time {
  margin-inline-start: auto;
}

</style>
