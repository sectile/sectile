<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { nextTick, shallowRef, useTemplateRef } from 'vue'
import { ArrowDown, MessageSquare } from '@lucide/vue'

const customerLines = [
  '주문한 책상이 아직 도착하지 않았어요.',
  '배송 조회가 이틀째 같은 상태예요.',
  '배송 조회 화면을 캡처해 첨부했습니다.',
  '오늘 안에 받을 수 있을까요?',
  '네, 기다릴게요. 감사합니다.',
]

const agentLines = [
  '주문번호를 확인하고 있습니다.',
  '택배사에 배송 상황을 문의했습니다.',
  '보내 주신 화면을 확인했습니다.',
  '내일 오전 중 도착할 예정입니다.',
  '기다리게 해 드려 죄송합니다. 배송비는 환불해 드렸습니다.',
]

// Odd messages come from the customer and even ones from the agent, two minutes apart from 09:00.
// Message 2n - 1 and its answer 2n share line n - 1, so each reply follows its question.
function messageOf(id: number) {
  const fromCustomer = id % 2 === 1
  const lines = fromCustomer ? customerLines : agentLines
  const minutes = 9 * 60 + id * 2
  const time = `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  return { author: fromCustomer ? '고객' : '상담사 한지우', text: lines[Math.floor((id - 1) / 2) % lines.length]!, time }
}

const messages = shallowRef(Array.from({ length: 120 }, (_, index) => index + 1))

const list = useTemplateRef('list')

const atLatest = defineModel<boolean>('atLatest', { default: false })

const unread = defineModel<number>('unread', { default: 0 })

const listHandlers = defineComponentHandlers('VirtualList', {
  planChange({ placements }) {
    atLatest.value = placements.findLast(item => item.visible)?.id === messages.value.length
    if (atLatest.value) unread.value = 0
  },
})

function showLatest() {
  list.value?.scrollToID(messages.value.length, 'end')
}

const receiveHandlers = defineComponentHandlers('Button', {
  async click() {
    const follow = atLatest.value
    messages.value = [...messages.value, messages.value.length + 1]
    if (!follow) {
      unread.value++
      return
    }
    await nextTick()
    showLatest()
  },
})

const showLatestHandlers = defineComponentHandlers('Button', { click: showLatest })
</script>

<template>
  <div class="chat-bar">
    <strong>배송 문의 상담</strong>
    <UIButton size="sm" variant="outline" v-bind="receiveHandlers">새 메시지 받기</UIButton>
  </div>
  <UIVirtualList ref="list" :items="messages" :get-i-d="id => id" :item-size="58" :initial-viewport="{ x: 0, y: 0, width: 724, height: 286 }"
    aria-label="배송 문의 상담 메시지" v-bind="listHandlers">
    <template #item="{ value }">
      <span class="example-label">
        <span class="example-label__icon" aria-hidden="true"><MessageSquare /></span>
        <span class="example-label__text">
          <strong>{{ messageOf(value).text }}</strong>
          <span class="example-label__detail">{{ messageOf(value).author }}, {{ messageOf(value).time }}</span>
        </span>
      </span>
    </template>
  </UIVirtualList>
  <div class="chat-actions">
    <UIButton :icon="ArrowDown" size="sm" variant="ghost" v-bind="showLatestHandlers">최신 메시지</UIButton>
  </div>
</template>

<style scoped>
.example-label {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.example-label__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  inline-size: 1.75rem;
  aspect-ratio: 1;
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent-ink);
}

.example-label__icon > svg {
  inline-size: 1rem;
  block-size: 1rem;
  stroke-width: 2;
}

.example-label__text {
  display: grid;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

:where(.example-label strong) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}
</style>

<style scoped>
.chat-actions {
  display: flex;
}

.chat-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
  min-block-size: var(--opus-control-height-sm);
  padding-inline: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}
</style>
