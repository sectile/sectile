<script setup lang="ts">
import { useActionBinding } from '@sectile/opus'
import { MessageSquare } from '@lucide/vue'
import { computed, ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example, { type ReviewComment } from '../sources/feed-focus.vue'

const incoming: readonly ReviewComment[] = [
  { id: 'confirmed', title: '최종 확인', time: '15:48', message: '테스트를 모두 마쳤습니다.' },
  { id: 'release', title: '배포 일정 공유', time: '15:55', message: '내일 오전 10시에 운영 환경에 반영합니다.' },
]

const status = ref('')

const sent = ref(0)

const waiting = ref(false)

let receive: ((comment: ReviewComment) => void) | undefined

// Stands in for the comment channel a service would push new comments through.
function subscribe(listener: (comment: ReviewComment) => void) {
  receive = listener
  return () => {
    if (receive === listener) receive = undefined
  }
}

// The delay leaves time to focus a comment before the next one arrives; unmounting cancels it.
const harness = createInternalPreviewHarness<number, ReviewComment>(index => incoming[index]!, { settings: { delayMs: 3000 } })

async function sendComment() {
  waiting.value = true
  try {
    const comment = await harness.read(sent.value)
    sent.value += 1
    receive?.(comment)
  } catch {
    // Unmounting the preview cancels the pending arrival.
  } finally {
    waiting.value = false
  }
}

// The button shows the wait as its own work and stays focusable when it becomes unavailable.
const send = useActionBinding({
  pending: waiting,
  canInvoke: () => !waiting.value && sent.value < incoming.length,
  invoke: sendComment,
})

const result = computed(() => waiting.value ? '3초 뒤 새 댓글이 도착합니다. 목록의 댓글에 포커스를 두세요.' : status.value)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton :icon="MessageSquare" size="sm" variant="outline" :action="send">
        {{ sent >= incoming.length ? "새 댓글을 모두 받음" : "3초 뒤 새 댓글 받기" }}
      </UIButton>
    </template>
    <Example v-model:status="status" :subscribe="subscribe" />
    <template #footer>
      <output aria-live="polite">{{ result }}</output>
    </template>
  </InternalExample>
</template>
