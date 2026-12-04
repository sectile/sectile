<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { MessageSquare } from "@lucide/vue";
import { computed, onBeforeUnmount, ref, useId } from "vue";

const prefix = useId();

const comments = ref([
  { id: "mobile", title: "모바일 동작 확인", author: "김민아", time: "15:40", message: "실패한 결제를 같은 주문에서 재시도하면 결제 버튼이 다시 활성화되고 새 주문은 생성되지 않습니다." },
  { id: "alerts", title: "결제 승인 오류 모니터링", author: "이도현", time: "15:22", message: "배포 후 30분 동안 승인 실패율과 중복 결제 경보를 확인하겠습니다. 이상이 있으면 이 스레드에 남길게요." },
  { id: "rollout", title: "단계적 적용 시작", author: "박유진", time: "15:06", message: "내부 테스트 계정으로 먼저 확인하고, 검증이 끝나면 전체 주문에 변경을 적용하겠습니다." },
]);

const incoming = { id: "confirmed", title: "전체 적용 전 확인 완료", author: "정지우", time: "15:48", message: "테스트 주문에서 승인부터 주문 확정까지 확인했습니다. 결제 승인 오류 경보도 정상 범위입니다." };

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
    status.value = "새 댓글이 곧 도착합니다. 지금 읽을 댓글을 선택해 보세요.";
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
      <div class="feed-demo__body">
        <strong>결제 개선 배포 스레드</strong>
        <span class="feed-demo__meta">댓글 {{ comments.length }}개 (최신순)</span>
      </div>
      <UIButton :icon="MessageSquare" size="sm" variant="outline" :disabled="receiving || received" v-bind="simulateIncomingCommentHandlers">
        {{ received ? "댓글 도착 완료" : receiving ? "댓글 도착 대기 중…" : "3초 뒤 댓글 받기" }}
      </UIButton>
    </header>
    <UIFeed
      v-slot="{ highlightedValue }" :items="items" :revision="revision" :request-generation="requestGeneration"
      :get-position="getPosition" label="결제 개선 배포 댓글" class="feed-demo__list" v-bind="feedHandlers"
    >
      <div class="feed-demo__scroll" style="max-block-size: 21rem; overflow: auto">
        <UIFeedItem
          v-for="comment in comments" :key="comment.id" :value="comment.id"
          :aria-labelledby="`${prefix}-${comment.id}`" :aria-setsize="comments.length" class="feed-demo__entry"
        >
          <div class="feed-demo__row">
            <h4 :id="`${prefix}-${comment.id}`" class="feed-demo__title">{{ comment.title }}</h4>
            <time class="feed-demo__time" :datetime="comment.time">{{ comment.time }}</time>
          </div>
          <p>{{ comment.message }}</p>
          <span class="feed-demo__meta">{{ comment.author }}</span>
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
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.feed-demo__entry {
  display: grid;
  gap: var(--ui-space-xs);
}

.feed-demo__entry--with-icon {
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  column-gap: var(--ui-space-sm);
}

.feed-demo__icon {
  display: grid;
  place-items: center;
  inline-size: 2rem;
  block-size: 2rem;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
}

.feed-demo__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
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

.feed-demo__byline {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--ui-space-xs);
}

.feed-demo__row > .feed-demo__time {
  margin-inline-start: auto;
}
</style>
