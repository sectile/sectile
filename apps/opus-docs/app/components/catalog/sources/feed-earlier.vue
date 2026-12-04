<script setup lang="ts">
import { History } from "@lucide/vue";
import { computed, ref, shallowRef, useId, useTemplateRef } from "vue";
import { defineComponentHandlers, useDataSource } from "@connextable/ui";

type WindowQuery = { direction: "before" | "after"; anchor: string | null; revision: number; generation: number };

const prefix = useId();

const scrollport = useTemplateRef<HTMLElement>("scrollport");

type Activity = { id: string; title: string; actor: string; time: string; detail: string };
const { initialHistory, total, readEarlier } = defineProps<{
  initialHistory: readonly Activity[];
  total: number;
  readEarlier: (before: string, signal: AbortSignal) => Promise<readonly Activity[]>;
}>();
const visible = shallowRef(initialHistory);
const hasEarlier = computed(() => visible.value.length < total);

const items = computed(() => visible.value.map(({ id }) => id));

const getPosition = (id: string) => total - visible.value.length + visible.value.findIndex(event => event.id === id) + 1;

const revision = ref(0);

const requestGeneration = ref(0);

const failed = defineModel<boolean>("failed", { default: false });

const status = defineModel<string>("status", { default: "" });

let activeGeneration: number | undefined;

const reader = useDataSource({
  async read(query: WindowQuery, { signal }) {
    const first = visible.value[0];
    if (query.direction !== "before" || !first || !hasEarlier.value) return [];
    return readEarlier(first.id, signal);
  },
}, { key: query => JSON.stringify([query.direction, query.anchor, query.revision, query.generation]) });

const feedHandlers = defineComponentHandlers("Feed", {
  async "windowRequest"({ value: direction, detail: { anchor, revision: fromRevision, requestGeneration: generation } }) {
    if (revision.value !== fromRevision) return;
    activeGeneration = generation;
    if (direction !== "before" || !hasEarlier.value) {
      reader.cancel();
      requestGeneration.value = generation;
      revision.value = fromRevision + 1;
      return;
    }
    failed.value = false;
    status.value = "이전 상담 기록을 불러오는 중입니다.";
    const outcome = await reader.request({ direction, anchor, revision: fromRevision, generation });
    if (activeGeneration !== generation || revision.value !== fromRevision || outcome.status === "canceled") return;
    if (outcome.status === "failed") {
      failed.value = true;
      status.value = "이전 기록을 불러오지 못했습니다. 다시 시도할 수 있습니다.";
    } else {
      visible.value = [...outcome.result, ...visible.value];
      status.value = hasEarlier.value
        ? `이전 상담 기록 ${outcome.result.length}건을 추가했습니다.`
        : "전체 상담 기록을 불러왔습니다.";
    }
    requestGeneration.value = generation;
    revision.value = fromRevision + 1;
  },
});
</script>

<template>
  <div class="feed-demo">
    <header class="feed-demo__header">
      <strong>배송지 정정 문의</strong>
      <span class="feed-demo__meta">CS-1042 ({{ visible.length }} / {{ total }}건)</span>
    </header>
    <UIFeed
      v-slot="{ pending }" :items="items" :revision="revision" :request-generation="requestGeneration"
      :get-position="getPosition" :scrollport="scrollport ?? undefined" label="배송지 정정 상담 기록"
      class="feed-demo__list" v-bind="feedHandlers"
    >
      <UIFeedLoadEarlier v-if="hasEarlier" as-child>
        <UIButton :icon="History" variant="outline" size="sm">
          {{ pending === "before" ? "이전 기록 불러오는 중…" : failed ? "이전 기록 다시 시도" : "이전 상담 기록 불러오기" }}
        </UIButton>
      </UIFeedLoadEarlier>
      <div ref="scrollport" class="feed-demo__scroll" style="max-block-size: 21rem; overflow: auto">
        <UIFeedItem
          v-for="event in visible" :key="event.id" :value="event.id"
          :aria-labelledby="`${prefix}-${event.id}`" :aria-setsize="total" class="feed-demo__entry"
        >
          <div class="feed-demo__row">
            <h4 :id="`${prefix}-${event.id}`" class="feed-demo__title">{{ event.title }}</h4>
            <time class="feed-demo__time" :datetime="event.time">{{ event.time }}</time>
          </div>
          <p>{{ event.detail }}</p>
          <span class="feed-demo__meta">{{ event.actor }}</span>
        </UIFeedItem>
      </div>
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

.feed-demo__meta,
.feed-demo__status {
  margin: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

.feed-demo__status:empty {
  position: absolute;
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

.feed-demo__status.feed-demo__error {
  color: var(--ui-color-danger);
}
</style>
