<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { nextTick, shallowRef, useTemplateRef } from 'vue'
import { ArrowDown, MessageSquare } from '@lucide/vue'

const replies = ['요청을 접수했습니다.', '첨부 파일을 확인했습니다.', '담당 팀에 전달했습니다.', '수정한 문서를 올렸습니다.']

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
  <div class="example-surface__bar">
    <strong>지원 대화</strong>
    <UIButton size="sm" variant="outline" v-bind="receiveHandlers">가상 메시지 받기</UIButton>
  </div>
  <UIVirtualList ref="list" :items="messages" :get-i-d="id => id" :item-size="58"
    aria-label="지원 대화 메시지" v-bind="listHandlers">
    <template #item="{ value }">
      <span class="example-label">
        <span class="example-label__icon" aria-hidden="true"><MessageSquare /></span>
        <span class="example-label__text">
          <strong>{{ replies[(value - 1) % replies.length]! }}</strong>
          <span class="example-label__detail">{{ `메시지 #${value}` }}</span>
        </span>
      </span>
    </template>
  </UIVirtualList>
  <UIButton :icon="ArrowDown" size="sm" variant="ghost" v-bind="showLatestHandlers">최신 메시지</UIButton>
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
  color: var(--opus-color-accent);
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
.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-md);
  min-block-size: var(--opus-control-height-small);
  padding-inline: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}
</style>
