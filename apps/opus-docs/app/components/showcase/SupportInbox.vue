<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui"
import { ArrowLeft, Check, RotateCcw, Search } from "@lucide/vue"
import { computed, nextTick, reactive, ref, useId, useTemplateRef } from "vue"

interface Message {
  person: string
  time: string
  body: string
  reply?: boolean
}

interface Thread {
  id: string
  subject: string
  customer: string
  closed: boolean
  messages: Message[]
}

const threads = ref<Thread[]>([
  { id: "CS-108", customer: "이해인", subject: "묶음 배송 주소를 바꿀 수 있나요?", closed: false, messages: [
    { person: "이해인", time: "09:12", body: "주문 OR-1125 수령지를 매장에서 사무실로 바꾸고 싶습니다. 아직 출고 전이면 변경 부탁드립니다." },
    { person: "운영팀", time: "09:28", body: "출고를 잠시 보류했습니다. 새 주소를 주문 상세에 입력하신 뒤 알려 주세요.", reply: true },
    { person: "이해인", time: "10:04", body: "주문 상세에서 주소를 수정했습니다. 확인 부탁드립니다." },
  ] },
  { id: "CS-107", customer: "정수빈", subject: "소량 인쇄 최소 수량 문의", closed: false, messages: [
    { person: "정수빈", time: "09:41", body: "A5 안내 리플릿이 30부 필요합니다. 디자인이 두 종류인데 각각 15부씩 제작할 수 있을까요?" },
  ] },
  { id: "CS-106", customer: "윤지수", subject: "주문 영수증 재발급", closed: true, messages: [
    { person: "윤지수", time: "어제", body: "지난주 주문 영수증을 다시 받을 수 있나요?" },
    { person: "운영팀", time: "어제", body: "주문 내역의 결제 정보에서 영수증을 다시 다운로드할 수 있습니다.", reply: true },
  ] },
  { id: "CS-105", customer: "한가람", subject: "포스터 인쇄용 PDF 확인", closed: false, messages: [
    { person: "한가람", time: "어제", body: "A3 크기로 만든 PDF를 보냈습니다. 재단 여백을 3 mm 넣으면 되는지 확인해 주세요." },
  ] },
])
const filters = [{ value: "all", label: "전체" }, { value: "open", label: "미처리" }, { value: "closed", label: "처리 완료" }]
const clock = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Seoul" })
const filter = ref<string | null>("all")
const query = ref("")
const selectedId = ref(threads.value[0]!.id)
const detailOpen = ref(false)
const drafts = reactive<Partial<Record<string, string>>>({})
const detailHeading = useTemplateRef<HTMLHeadingElement>("detailHeading")
const messages = useTemplateRef("messages")
const replyId = useId()
const searchId = useId()

const visibleThreads = computed(() => {
  const search = query.value.trim().toLowerCase()
  return threads.value.filter(thread => (filter.value === "all" || thread.closed === (filter.value === "closed"))
    && [thread.id, thread.subject, thread.customer].some(text => text.toLowerCase().includes(search)))
})
const active = computed(() => visibleThreads.value.find(thread => thread.id === selectedId.value) ?? visibleThreads.value[0])
let openedFrom: HTMLElement | null = null

const threadHandlers = new Map(threads.value.map(({ id }) => [id, defineComponentHandlers("Button", {
  async onClick(event) {
    openedFrom = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
    selectedId.value = id
    detailOpen.value = true
    await nextTick()
    if (!openedFrom?.getClientRects().length) detailHeading.value?.focus()
  },
})]))

async function closeThread() {
  detailOpen.value = false
  await nextTick()
  if (openedFrom?.getClientRects().length) openedFrom.focus()
  else document.getElementById(searchId)?.focus()
}

async function addReply(thread: Thread) {
  const body = drafts[thread.id]?.trim()
  if (!body || thread.closed) return
  thread.messages.push({ person: "운영팀", time: clock.format(new Date()), body, reply: true })
  delete drafts[thread.id]
  await nextTick()
  if (active.value?.id === thread.id) messages.value?.scrollToEdge("bottom", "instant")
}

function toggleClosed(thread: Thread) {
  thread.closed = !thread.closed
  if (!visibleThreads.value.some(item => item.id === thread.id)) void closeThread()
}

const closeThreadHandlers = defineComponentHandlers("Button", { onClick: closeThread })
</script>

<template>
  <main class="support-inbox" aria-label="고객 문의함">
    <header class="inbox-header"><h1>고객 문의함</h1></header>
    <div class="inbox-layout" :data-detail-open="detailOpen || undefined">
      <aside class="inbox-list" aria-label="문의 목록">
        <div class="inbox-filters">
          <UIInput :id="searchId" v-model="query" label="문의 검색" placeholder="제목, 고객 이름, 문의 번호" clearable>
            <template #leading><Search aria-hidden="true" /></template>
          </UIInput>
          <UISelect v-model="filter" :options="filters" label="문의 상태" />
        </div>
        <ul v-if="visibleThreads.length" class="inbox-threads">
          <li v-for="thread in visibleThreads" :key="thread.id">
            <UIButton block layout="navigation" variant="ghost" class="inbox-thread" :aria-current="active?.id === thread.id ? 'true' : undefined"
              v-bind="threadHandlers.get(thread.id) ?? {}">
              <span class="inbox-thread__summary">
                <span class="inbox-thread__meta">{{ thread.customer }} <span>{{ thread.id }}</span></span>
                <strong>{{ thread.subject }}</strong>
                <small v-if="drafts[thread.id]?.trim()">작성 중인 답변</small>
              </span>
              <UIBadge v-if="!thread.closed" tone="accent">미처리</UIBadge>
            </UIButton>
          </li>
        </ul>
        <p v-else class="inbox-empty">조건에 맞는 문의가 없습니다.</p>
      </aside>

      <section v-if="active" class="inbox-detail" aria-label="문의 상세">
        <header class="inbox-detail__header">
          <UIButton class="inbox-back" :icon="ArrowLeft" variant="ghost" size="sm" v-bind="closeThreadHandlers">목록</UIButton>
          <div class="inbox-detail__title">
            <h2 ref="detailHeading" tabindex="-1">{{ active.subject }}</h2>
            <span>{{ active.customer }} <span class="inbox-case-id">{{ active.id }}</span></span>
          </div>
          <UIButton :icon="active.closed ? RotateCcw : Check" variant="outline" size="sm" @click="toggleClosed(active)">
            {{ active.closed ? '다시 열기' : '처리 완료' }}
          </UIButton>
        </header>
        <UIScrollArea ref="messages" class="inbox-messages" label="문의 대화" fade>
          <ol class="inbox-transcript" aria-live="polite">
            <li v-for="(message, position) in active.messages" :key="position" :data-reply="message.reply || undefined">
              <div><strong>{{ message.person }}</strong><span>{{ message.time }}</span></div>
              <p>{{ message.body }}</p>
            </li>
          </ol>
        </UIScrollArea>
        <div v-if="!active.closed" class="inbox-composer">
          <label :for="replyId">답변</label>
          <UIInput :id="replyId" :key="active.id" :model-value="drafts[active.id] ?? ''" multiline :rows="2" maxlength="500"
            @update:model-value="drafts[active.id] = $event" />
          <UIButton size="sm" :disabled="!drafts[active.id]?.trim()" @click="addReply(active)">답변 등록</UIButton>
        </div>
        <p v-else class="inbox-closed" role="status">처리 완료된 문의입니다.</p>
      </section>
    </div>
  </main>
</template>

<style scoped>
.support-inbox {
  container: inbox / inline-size;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  block-size: 100%;
  background: var(--ui-color-surface);
}

.inbox-header, .inbox-detail__header { padding: var(--ui-space-sm) var(--ui-space-lg); border-block-end: 1px solid var(--ui-color-divider); }
.inbox-header h1, .inbox-detail h2 { margin: 0; }
.inbox-header h1 { font-size: var(--ui-font-size-lg); }
.inbox-detail h2 { font-size: var(--ui-font-size-body); overflow-wrap: anywhere; }
.inbox-layout { display: grid; grid-template-columns: minmax(14rem, 31%) minmax(0, 1fr); }
.inbox-list { overflow: auto; min-inline-size: 0; border-inline-end: 1px solid var(--ui-color-divider); background: var(--ui-color-surface-muted); }
.inbox-filters { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-xs); padding: var(--ui-space-sm); }
.inbox-threads { list-style: none; margin: 0; padding: 0 var(--ui-space-sm) var(--ui-space-sm); }
.inbox-threads .inbox-thread { padding: var(--ui-space-sm); text-align: start; }
.inbox-thread[aria-current="true"] { background: var(--ui-color-accent-soft); }
.inbox-thread__summary { display: grid; flex: 1 1 auto; gap: var(--ui-space-2xs); min-inline-size: 0; overflow-wrap: anywhere; }
.inbox-thread__meta, .inbox-detail__title > span, .inbox-empty, .inbox-closed { font-size: var(--ui-font-size-body-sm); color: var(--ui-color-text-muted); }
.inbox-thread__meta span, .inbox-case-id { margin-inline-start: var(--ui-space-xs); }
.inbox-thread__summary small { color: var(--ui-color-accent); }
.inbox-detail { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; min-inline-size: 0; min-block-size: 0; }
.inbox-detail__header { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); }
.inbox-detail__title { flex: 1 1 auto; min-inline-size: 0; }
.inbox-detail__header .inbox-back { display: none; }
.inbox-messages { --ui-scroll-area-max-height: none; --ui-scroll-area-border: 0; --ui-scroll-area-radius: 0; }
.inbox-transcript { display: grid; gap: var(--ui-space-md); margin: 0; padding: var(--ui-space-lg); list-style: none; }
.inbox-transcript li { inline-size: fit-content; max-inline-size: min(100%, 48ch); }
.inbox-transcript li[data-reply] { justify-self: end; }
.inbox-transcript li div { display: flex; align-items: baseline; gap: var(--ui-space-sm); font-size: var(--ui-font-size-body-sm); }
.inbox-transcript li div span { color: var(--ui-color-text-muted); }
.inbox-transcript p { margin: var(--ui-space-xs) 0 0; padding: var(--ui-space-sm); border-radius: var(--ui-radius-md); background: var(--ui-color-surface-muted); white-space: pre-wrap; overflow-wrap: anywhere; }
.inbox-transcript li[data-reply] p { background: var(--ui-color-accent-soft); }
.inbox-composer { display: grid; gap: var(--ui-space-xs); padding: var(--ui-space-sm) var(--ui-space-lg); border-block-start: 1px solid var(--ui-color-divider); }
.inbox-composer label { font-size: var(--ui-font-size-body-sm); font-weight: 600; }
.inbox-composer > :last-child { justify-self: end; }
.inbox-empty, .inbox-closed { margin: 0; padding: var(--ui-space-sm) var(--ui-space-lg); }

@container inbox (inline-size <= 40rem) {
  .inbox-layout { grid-template-columns: minmax(0, 1fr); }
  .inbox-layout[data-detail-open] .inbox-list, .inbox-layout:not([data-detail-open]) .inbox-detail { display: none; }
  .inbox-detail__header .inbox-back { display: inline-flex; }
}
</style>
