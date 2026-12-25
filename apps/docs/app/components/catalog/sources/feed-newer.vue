<script setup lang="ts">
import { defineComponentHandlers, useDataSource } from '@sectile/opus'
import { ArrowDown } from '@lucide/vue'
import { computed, ref, shallowRef, useId } from 'vue'

type Notice = { id: string; title: string; time: string }

const prefix = useId()

const { initialNotifications, total, readNewer } = defineProps<{
  initialNotifications: readonly Notice[]
  total: number
  // Reads what stands after the notification; `null` asks for the first ones.
  readNewer: (after: string | null, signal: AbortSignal) => Promise<readonly Notice[]>
}>()

const visible = shallowRef(initialNotifications)

const items = computed(() => visible.value.map(({ id }) => id))

const queued = computed(() => total - visible.value.length)

const revision = ref(0)

const requestGeneration = ref(0)

const failed = ref(false)

const status = defineModel<string>('status', { default: '' })

const reader = useDataSource({
  read: (after: string | null, { signal }) => readNewer(after, signal),
})

const feedHandlers = defineComponentHandlers('Feed', {
  async requestWindow({ anchor, requestGeneration: generation }) {
    failed.value = false
    status.value = '새 알림을 불러오는 중입니다.'
    const outcome = await reader.request(anchor)
    if (outcome.status === 'canceled') return
    if (outcome.status === 'failed') {
      failed.value = true
      status.value = '새 알림을 불러오지 못했습니다. 다시 시도할 수 있습니다.'
    } else {
      visible.value = [...visible.value, ...outcome.result]
      revision.value += 1
      status.value = `새 알림 ${outcome.result.length}개를 추가했습니다.`
    }
    requestGeneration.value = generation
  },
})
</script>

<template>
  <div class="feed-demo">
    <UIFeed
      v-slot="{ pending }" :items="items" :total="total" :revision="revision" :request-generation="requestGeneration"
      label="정산 알림" class="feed-demo__list" v-bind="feedHandlers"
    >
      <UIFeedItem
        v-for="notice in visible" :key="notice.id" :value="notice.id"
        :aria-labelledby="`${prefix}-${notice.id}`" class="feed-demo__row"
      >
        <h4 :id="`${prefix}-${notice.id}`" class="feed-demo__title">{{ notice.title }}</h4>
        <time class="feed-demo__time" :datetime="notice.time">{{ notice.time }}</time>
      </UIFeedItem>
      <UIFeedLoadNewer v-if="queued > 0" as-child>
        <UIButton :icon="ArrowDown" variant="outline" size="sm">
          {{ pending === "after" ? "새 알림 불러오는 중…" : failed ? "새 알림 다시 불러오기" : `새 알림 ${queued}개 불러오기` }}
        </UIButton>
      </UIFeedLoadNewer>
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

.feed-demo__row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--opus-space-xs) var(--opus-space-md);
}

.feed-demo__list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-sm);
  inline-size: 100%;
}

.feed-demo .feed-demo__title {
  margin: 0;
  color: var(--opus-color-text);
  font-size: var(--opus-font-size-body);
  font-weight: 650;
  line-height: 1.4;
}

.feed-demo__time {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  font-variant-numeric: tabular-nums;
  margin-inline-start: auto;
}
</style>
