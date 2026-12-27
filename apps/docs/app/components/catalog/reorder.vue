<script setup lang="ts">
import { ref } from 'vue'

const durations: Record<string, number> = {
  '서비스 소개': 5,
  '신기능 시연': 15,
  '고객 사례 발표': 10,
  '질의응답': 15,
}
const items = ref<readonly string[]>(Object.keys(durations))
</script>

<template>
  <UISequenceReorder
    v-model:items="items"
    label="행사 프로그램 순서"
    keyboard-mode="preview"
    v-slot="{ interaction, getPreviewState }"
  >
    <div class="session-order">
      <UIReorderGroup as="ol" framed :interaction="interaction" :get-preview-state="getPreviewState">
        <UISequenceReorderItem v-for="id in items" :key="id" :value="id" as="li" v-slot="{ position }">
          <span class="session-order__position" aria-hidden="true">{{ position }}</span>
          <strong>{{ id }}</strong>
          <span class="session-order__duration">{{ durations[id] }}분</span>
        </UISequenceReorderItem>
        <template #preview="{ id, position }">
          <span class="session-order__position">{{ position }}</span>
          <strong>{{ id }}</strong>
          <span class="session-order__duration">{{ durations[id] }}분</span>
        </template>
      </UIReorderGroup>
    </div>
    <UIReorderFeedback :interaction="interaction" :get-preview-state="getPreviewState">
      <template #lift="{ id, position }">
        <span class="session-order__position">{{ position }}</span>
        <strong>{{ id }}</strong>
        <span class="session-order__duration">{{ durations[id] }}분</span>
      </template>
    </UIReorderFeedback>
  </UISequenceReorder>
</template>

<style scoped>
.session-order {
  inline-size: min(100%, 30rem);
  margin-inline: auto;
}

.session-order__position {
  display: grid;
  flex: none;
  place-items: center;
  inline-size: 1.75rem;
  block-size: 1.75rem;
  /* The position sits at the item's padding like the handle, so it shares the handle's inner corners. */
  border-radius: var(--opus-reorder-handle-radius);
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent-ink);
  font-size: var(--opus-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}

.session-order__duration {
  flex: none;
  margin-inline-start: auto;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}
</style>
