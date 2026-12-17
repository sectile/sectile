<script lang="ts">
const actions = [
  { title: '검토 요청', detail: '초안을 공유하고 의견을 요청했습니다.' },
  { title: '일정 변경', detail: '다음 점검 시간을 팀 일정에 반영했습니다.' },
  { title: '자료 첨부', detail: '검토할 자료를 작업 기록에 연결했습니다.' },
  { title: '검토 완료', detail: '수정 사항을 확인하고 검토를 완료했습니다.' },
  { title: '작업 배정', detail: '후속 작업을 담당자에게 배정했습니다.' },
  { title: '회의 기록', detail: '논의한 안건과 결정 사항을 추가했습니다.' },
]

const projects = ['11월 정산', '신제품 촬영', '예약 화면 개선', '디자인 시스템', '물류 운영', '고객 지원']

const people = ['정지우', '이서준', '김민지', '박다현', '최유진']

const formatter = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Seoul' })

export const pageSize = 24
export const activityCount = 240

export function activityPage(offset: number) {
  return Array.from({ length: Math.max(0, Math.min(pageSize, activityCount - offset)) }, (_, item) => {
    const index = offset + item
    const action = actions[index % actions.length]!
    const project = projects[Math.floor(index / actions.length) % projects.length]!
    const person = people[index % people.length]!
    const time = new Date(Date.UTC(2026, 10, 22, 7) - index * 37 * 60_000)
    return { ...action, project, person, time: time.toISOString(), date: formatter.format(time) }
  })
}

export type ActivityStatus = 'idle' | 'loading' | 'failed'
</script>

<script setup lang="ts">
import { useInfiniteScroll, useScrollArea } from '@sectile/opus'
import { computed, shallowRef } from 'vue'

type Activity = ReturnType<typeof activityPage>[number]

const { auto = true, readActivities = activityPage } = defineProps<{
  auto?: boolean
  readActivities?: (offset: number, signal: AbortSignal) => readonly Activity[] | Promise<readonly Activity[]>
}>()

const displayed = defineModel<number>('displayed', { default: pageSize })

const status = defineModel<ActivityStatus>('status', { default: 'idle' })

const history = shallowRef<readonly Activity[]>(activityPage(0))

const hasMore = computed(() => history.value.length < activityCount)

const viewport = shallowRef<HTMLDivElement | null>(null)

const content = shallowRef<HTMLElement | null>(null)

const scroll = useScrollArea(viewport, { content })

const { loading, failure, canLoadMore, loadMore } = useInfiniteScroll(scroll, {
  auto: () => auto,
  hasMore,
  distance: 24,
  onLoadStatusChange({ current }) { status.value = current },
  source: {
    async read(_, { signal }) {
      const page = await readActivities(history.value.length, signal)
      signal.throwIfAborted()
      history.value = [...history.value, ...page]
      displayed.value = history.value.length
    },
  },
})

const { state } = scroll
</script>

<template>
  <div class="activity-scroll">
    <div class="activity-scroll__frame">
      <div ref="viewport" class="activity-scroll__viewport" role="region"
        aria-label="최근 활동" tabindex="0" :aria-busy="loading">
        <UIScrollFade :viewport="viewport" :state="state" :edges="['bottom']">
          <ul ref="content">
            <li v-for="entry in history" :key="entry.time">
              <div>
                <strong>{{ entry.title }}</strong>
                <small>
                  <span>{{ entry.project }}</span>
                  <time :datetime="entry.time">{{ entry.date }}</time>
                </small>
              </div>
              <p>{{ entry.person }} 님이 {{ entry.detail }}</p>
            </li>
          </ul>
        </UIScrollFade>
      </div>
    </div>
    <div class="activity-scroll__actions">
      <UIButton size="sm" variant="outline" :loading="loading" :aria-disabled="!canLoadMore" @click="loadMore()">
        {{ failure ? '다시 시도' : '이전 활동 불러오기' }}
      </UIButton>
    </div>
  </div>
</template>

<style scoped>
.activity-scroll { inline-size: 100%; }
.activity-scroll__frame { position: relative; overflow: clip; border: 1px solid var(--opus-color-border); border-radius: var(--opus-radius-lg); }
.activity-scroll__viewport {
  max-block-size: clamp(23rem, 53dvh, 34rem);
  overflow: auto;
  border-radius: calc(var(--opus-radius-lg) - 1px);
  scrollbar-width: thin;
  scrollbar-color: var(--opus-scrollbar-thumb) var(--opus-scrollbar-track);
  scrollbar-gutter: stable;
}
.activity-scroll__viewport:focus-visible { outline: none; }
.activity-scroll__frame:has(> .activity-scroll__viewport:focus-visible) {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}
.activity-scroll__viewport ul { margin: 0; padding: 0 var(--opus-space-md); list-style: none; }
.activity-scroll__viewport li { padding: var(--opus-space-lg) var(--opus-space-sm); font-size: var(--opus-font-size-body); }
.activity-scroll__viewport li + li { border-block-start: 1px solid var(--opus-color-divider); }
.activity-scroll__viewport li div { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--opus-space-xs) var(--opus-space-md); }
.activity-scroll__viewport strong { font-weight: 650; }
.activity-scroll__viewport small {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--opus-space-xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}
.activity-scroll__viewport time { font-size: var(--opus-font-size-caption); font-variant-numeric: tabular-nums; }
.activity-scroll__viewport li p { margin: var(--opus-space-xs) 0 0; color: var(--opus-color-text-muted); font-size: var(--opus-font-size-body-sm); }
.activity-scroll__actions { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--opus-space-sm); }
.activity-scroll__actions { margin-block-start: var(--opus-space-sm); color: var(--opus-color-text-muted); font-size: var(--opus-font-size-metadata); }
.activity-scroll__actions button[aria-disabled="true"]:not([data-loading]) { color: var(--opus-color-disabled); cursor: default; }
</style>
