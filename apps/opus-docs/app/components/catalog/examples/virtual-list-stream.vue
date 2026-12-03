<script setup lang="ts">
import { useComponentTransition } from "@connextable/ui";
import { onScopeDispose, ref, shallowRef, useTemplateRef, watch } from "vue";

const batchSize = 40;
const total = 480;
const list = useTemplateRef("list");
const entries = shallowRef(Array.from({ length: batchSize }, (_, index) => index + 1));
const loading = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

function loadAfter(lastVisible: number) {
  if (loading.value || entries.value.length >= total || lastVisible < entries.value.length - 3) return;
  loading.value = true;
  timer = setTimeout(() => {
    const offset = entries.value.length;
    const count = Math.min(batchSize, total - offset);
    entries.value = [...entries.value, ...Array.from({ length: count }, (_, index) => offset + index + 1)];
    loading.value = false;
  }, 450);
}

onScopeDispose(() => clearTimeout(timer));

const { latest, transition } = useComponentTransition("VirtualList", "plan");
watch(latest, change => {
  if (!change) return;
  const { placements } = change.current;
  const last = placements.findLast(item => item.visible);
  if (last) loadAfter(Number(last.id));
}, { flush: "sync" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIVirtualList
      ref="list"
      :items="entries"
      :get-i-d="id => id"
      :item-size="40"
      :aria-busy="loading"
      aria-label="배치로 불러오는 처리 기록"
      :transition
    >
      <template #item="{ value }">처리 기록 #{{ value }}</template>
    </UIVirtualList>
    <div class="example-actions example-actions--footer">
      <UIButton size="sm" variant="outline" :loading="loading"
        @click="list?.scrollToID(entries.length, 'end')">불러온 끝으로 이동</UIButton>
    </div>
    <template #footer>
      <output aria-live="polite">{{ loading ? '다음 기록을 불러오는 중' : `${entries.length} / ${total}건 불러옴` }}</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
