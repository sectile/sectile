<script setup lang="ts">
import { defineComponentHandlers, useComponentTransition } from "@connextable/ui";
import { nextTick, ref, shallowRef, useTemplateRef, watch } from "vue";
import { ArrowDown, MessageSquare } from "@lucide/vue";

const replies = ["요청을 접수했습니다.", "첨부 파일을 확인했습니다.", "담당 팀에 전달했습니다.", "수정한 문서를 올렸습니다."];
const messages = shallowRef(Array.from({ length: 120 }, (_, index) => index + 1));
const list = useTemplateRef("list");
const atLatest = ref(false);
const unread = ref(0);
const { latest, transition } = useComponentTransition("VirtualList", "plan");
watch(latest, change => {
  if (!change) return;
  const { placements } = change.current;
  atLatest.value = placements.findLast(item => item.visible)?.id === messages.value.length;
  if (atLatest.value) unread.value = 0;
}, { flush: "sync" });

function showLatest() {
  list.value?.scrollToID(messages.value.length, "end");
}

const receiveHandlers = defineComponentHandlers("Button", {
  async click() {
    const follow = atLatest.value;
    messages.value = [...messages.value, messages.value.length + 1];
    if (!follow) {
      unread.value++;
      return;
    }
    await nextTick();
    showLatest();
  },
});

const showLatestHandlers = defineComponentHandlers("Button", { click: showLatest });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-surface__bar">
      <strong>지원 대화</strong>
      <UIButton size="sm" variant="outline" v-bind="receiveHandlers">가상 메시지 받기</UIButton>
    </div>
    <UIVirtualList ref="list" :items="messages" :get-i-d="id => id" :item-size="58"
      aria-label="지원 대화 메시지" :transition>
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
    <template #footer>
      <output aria-live="polite">{{ unread ? `새 메시지 ${unread}개` : atLatest ? '최신 메시지를 보고 있음' : '이전 메시지를 보고 있음' }}</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped src="../example-label.css" />
<style scoped src="../example-surface.css" />
