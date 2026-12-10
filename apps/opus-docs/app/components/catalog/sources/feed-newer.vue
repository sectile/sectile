<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ArrowDown } from "@lucide/vue";
import { computed, onBeforeUnmount, ref, useId } from "vue";

const prefix = useId();

const notifications = [
  { id: "review", title: "정산 내역 검토 요청", time: "09:20" },
  { id: "access", title: "거래 내역 접근 권한 승인", time: "09:46" },
  { id: "comments", title: "정산표에 답변 등록", time: "10:04" },
  { id: "export", title: "검토용 CSV 생성 완료", time: "10:19" },
];

const visibleCount = ref(2);

const visible = computed(() => notifications.slice(0, visibleCount.value));

const items = computed(() => visible.value.map(({ id }) => id));

const queued = computed(() => notifications.length - visibleCount.value);

const getPosition = (id: string) => notifications.findIndex((entry) => entry.id === id) + 1;

const revision = ref(0);

const requestGeneration = ref(0);

const status = defineModel<string>("status", { default: "" });

let timer: ReturnType<typeof setTimeout> | undefined;

const feedHandlers = defineComponentHandlers("Feed", {
  "windowRequest"({ value: direction, detail: { revision: fromRevision, requestGeneration: generation } }) {
    function settle() {
      requestGeneration.value = generation;
      revision.value = fromRevision + 1;
    }

    if (direction !== "after" || queued.value === 0) {
      settle();
      return;
    }

    const count = queued.value;
    status.value = "새 알림을 불러오는 중입니다.";
    timer = setTimeout(() => {
      visibleCount.value += count;
      status.value = `새 알림 ${count}개를 추가했습니다.`;
      settle();
    }, 500);
  },
});

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="feed-demo">
    <UIFeed
      v-slot="{ pending }" :items="items" :revision="revision" :request-generation="requestGeneration"
      :set-size="notifications.length" :get-position="getPosition" label="정산 알림"
      class="feed-demo__list" v-bind="feedHandlers"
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
          {{ pending === "after" ? "새 알림 불러오는 중…" : `새 알림 ${queued}개 불러오기` }}
        </UIButton>
      </UIFeedLoadNewer>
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

.feed-demo__row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--ui-space-xs) var(--ui-space-md);
}

.feed-demo__list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--ui-space-sm);
  inline-size: 100%;
}

.feed-demo .feed-demo__title {
  margin: 0;
  color: var(--ui-color-text);
  font-size: var(--ui-font-size-body);
  font-weight: 650;
  line-height: 1.4;
}

.feed-demo__time {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-caption);
  font-variant-numeric: tabular-nums;
  margin-inline-start: auto;
}
</style>
