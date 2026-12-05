<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { MessageSquare } from "@lucide/vue";
import { computed, onBeforeUnmount, ref, useId } from "vue";

const prefix = useId();

const comments = ref([
  { id: "mobile", title: "모바일 확인", time: "15:40", message: "모바일에서 결제를 완료했습니다." },
  { id: "alerts", title: "알림 확인", time: "15:22", message: "오류 알림이 정상적으로 도착했습니다." },
  { id: "rollout", title: "테스트 시작", time: "15:06", message: "검토 환경에 변경 사항을 적용했습니다." },
]);

const incoming = { id: "confirmed", title: "최종 확인", time: "15:48", message: "테스트를 모두 마쳤습니다." };

const items = computed(() => comments.value.map(({ id }) => id));

const getPosition = (id: string) => items.value.indexOf(id) + 1;

const revision = ref(0);

const requestGeneration = ref<number>();

const receiving = ref(false);

const received = ref(false);

const status = defineModel<string>("status", { default: "" });

let timer: ReturnType<typeof setTimeout> | undefined;

const simulateIncomingCommentHandlers = defineComponentHandlers("Button", {
  click() {
    receiving.value = true;
    status.value = "새 댓글이 도착할 예정입니다.";
    timer = setTimeout(() => {
      comments.value = [incoming, ...comments.value];
      requestGeneration.value = undefined;
      revision.value++;
      receiving.value = false;
      received.value = true;
      status.value = "새 댓글 1개가 맨 위에 추가됐습니다.";
    }, 3000);
  },
});

const feedHandlers = defineComponentHandlers("Feed", {
  "windowRequest"({ detail: { revision: fromRevision, requestGeneration: generation } }) {
    requestGeneration.value = generation;
    revision.value = fromRevision + 1;
  },
});

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="feed-demo">
    <header class="feed-demo__header">
      <strong>검토 댓글</strong>
      <UIButton :icon="MessageSquare" size="sm" variant="outline" :disabled="receiving || received" v-bind="simulateIncomingCommentHandlers">
        {{ received ? "댓글 도착 완료" : receiving ? "댓글 도착 대기 중…" : "3초 뒤 댓글 받기" }}
      </UIButton>
    </header>
    <UIFeed
      v-slot="{ highlightedValue }" :items="items" :revision="revision" :request-generation="requestGeneration"
      :get-position="getPosition" label="검토 댓글" class="feed-demo__list" v-bind="feedHandlers"
    >
      <div class="feed-demo__scroll">
        <UIFeedItem
          v-for="comment in comments" :key="comment.id" :value="comment.id"
          :aria-labelledby="`${prefix}-${comment.id}`" :aria-setsize="comments.length" class="feed-demo__entry"
        >
          <div class="feed-demo__row">
            <h4 :id="`${prefix}-${comment.id}`" class="feed-demo__title">{{ comment.title }}</h4>
            <time class="feed-demo__time" :datetime="comment.time">{{ comment.time }}</time>
          </div>
          <p>{{ comment.message }}</p>
        </UIFeedItem>
      </div>
      <span class="feed-demo__meta">
        현재 항목 <strong>{{ comments.find(({ id }) => id === highlightedValue)?.title }}</strong>
      </span>
    </UIFeed>
  </div>
</template>

<style scoped>
.feed-demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--ui-space-md);
  inline-size: min(100%, 34rem);
}

.feed-demo__header,
.feed-demo__row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--ui-space-xs) var(--ui-space-md);
}

.feed-demo__header {
  align-items: center;
}

.feed-demo__list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--ui-space-sm);
  inline-size: 100%;
}

.feed-demo__scroll {
  display: grid;
  gap: var(--ui-space-sm);
  max-block-size: 15rem;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.feed-demo__entry {
  display: grid;
  gap: var(--ui-space-xs);
}

.feed-demo .feed-demo__title {
  margin: 0;
  color: var(--ui-color-text);
  font-size: var(--ui-font-size-body);
  font-weight: 650;
  line-height: 1.4;
}

.feed-demo__entry p {
  margin: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.feed-demo__meta {
  margin: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

.feed-demo__time {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-caption);
  font-variant-numeric: tabular-nums;
}

.feed-demo__row > .feed-demo__time {
  margin-inline-start: auto;
}
</style>
