<script setup lang="ts">
import { ArrowUp, Check } from '@lucide/vue'
import { computed, nextTick, onScopeDispose, ref, useTemplateRef } from 'vue'
import { answer, assistantCommands, type AssistantAnswer, type AssistantCommand } from './writing-editor-data'

const { file, text } = defineProps<{ file: string; text: string }>()
const emit = defineEmits<{ change: [text: string] }>()

interface Message extends AssistantAnswer {
  id: number
  mine?: boolean
  applied?: boolean
}

const messages = ref<Message[]>([
  { id: 0, text: '열어 둔 문서를 읽고 답합니다. 아래에서 할 일을 고르거나 직접 물어보세요.' },
])
const draft = ref('')
const waiting = ref(false)
const scroll = useTemplateRef('scroll')
const sendable = computed(() => draft.value.trim() !== '' && !waiting.value)
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined
onScopeDispose(() => clearTimeout(timer))

async function say(message: Omit<Message, 'id'>) {
  messages.value.push({ id: nextId++, ...message })
  await nextTick()
  scroll.value?.scrollToEdge('bottom')
}

function ask(question: string, command: AssistantCommand | undefined) {
  if (waiting.value) return
  waiting.value = true
  void say({ text: question, mine: true })
  timer = setTimeout(() => {
    waiting.value = false
    void say(command ? answer(command, text) : { text: `예시 화면이라 정해진 질문에만 답합니다. ${assistantCommands.map(item => `"${item.label}"`).join(', ')} 중에서 골라 보세요.` })
  }, 700)
}

function send() {
  if (!sendable.value) return
  const question = draft.value.trim()
  draft.value = ''
  ask(question, assistantCommands.find(item => question.includes(item.label.split(' ')[0]!))?.id)
}

function apply(message: Message) {
  if (message.change === undefined || message.applied) return
  message.applied = true
  emit('change', message.change)
}

function sendOnEnter(event: KeyboardEvent) {
  if (event.shiftKey || event.isComposing) return
  event.preventDefault()
  send()
}
</script>

<template>
  <div class="assistant">
    <UIScrollArea ref="scroll" label="도우미와 나눈 대화" :framed="false" fade>
      <ol class="assistant__messages" aria-live="polite">
        <li v-for="message in messages" :key="message.id" :data-mine="message.mine || undefined">
          <p>{{ message.text }}</p>
          <ul v-if="message.list"><li v-for="line in message.list" :key="line">{{ line }}</li></ul>
          <UIButton v-if="message.change !== undefined" :icon="Check" size="sm" variant="outline" :disabled="message.applied"
            @click="apply(message)">{{ message.applied ? '고쳤습니다' : '모두 고치기' }}</UIButton>
        </li>
        <li v-if="waiting"><UISkeleton :lines="2" /></li>
      </ol>
    </UIScrollArea>
    <div class="assistant__composer">
      <div class="assistant__commands" role="group" aria-label="자주 하는 질문">
        <UIButton v-for="command in assistantCommands" :key="command.id" size="xs" variant="outline" :disabled="waiting"
          @click="ask(command.label, command.id)">{{ command.label }}</UIButton>
      </div>
      <UITextField v-model="draft" multiline :rows="2" :max-rows="6" :aria-label="`${file}에 대해 묻기`" placeholder="이 문서에 대해 묻기" @keydown.enter="sendOnEnter">
        <template #trailing>
          <UIIconButton :icon="ArrowUp" size="sm" label="보내기" :disabled="!sendable" @click="send" />
        </template>
      </UITextField>
    </div>
  </div>
</template>

<style scoped>
.assistant { display: grid; grid-template-rows: minmax(0, 1fr) auto; block-size: 100%; min-block-size: 0; }

.assistant__messages { display: grid; gap: var(--opus-space-md); margin: 0; padding: 0 0 var(--opus-space-md); list-style: none; }
.assistant__messages > li { display: grid; justify-items: start; gap: var(--opus-space-xs); min-inline-size: 0; overflow-wrap: anywhere; }
.assistant__messages > li[data-mine] {
  justify-self: end;
  padding: var(--opus-space-xs) var(--opus-space-sm);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-selected);
}

.assistant__messages p { margin: 0; }
.assistant__messages ul { display: grid; gap: var(--opus-space-2xs); margin: 0; padding-inline-start: 1.25em; }

.assistant__composer { display: grid; gap: var(--opus-space-sm); padding-block-start: var(--opus-space-sm); }
.assistant__commands { display: flex; flex-wrap: wrap; gap: var(--opus-space-xs); }
</style>
